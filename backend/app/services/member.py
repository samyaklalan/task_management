"""Project members (docs/api.md, MEM-1 to MEM-4)."""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import (
    AlreadyMemberError,
    InvalidReferenceError,
    NotFoundError,
    PermissionDeniedError,
    SelfLockoutError,
)
from app.core.permissions import Action, Feature, is_org_scoped
from app.db.errors import constraint_name
from app.models import Project, Role, User
from app.repositories import member as member_repository
from app.repositories import role as role_repository
from app.repositories import user as user_repository
from app.schemas.common import Page, RoleRef, UserRef
from app.schemas.member import AddMemberRequest, ChangeMemberRoleRequest, MemberOut
from app.services.authorization import Permissions
from app.utils.pagination import PageParams

_UNKNOWN_ROLE = "This role doesn't exist in your organization."
_UNKNOWN_USER = "This user doesn't exist in your organization or is deactivated."
_STRONGER_ROLE = "You can't give a role with permissions you don't have yourself."
_STRONGER_MEMBER = "You can't remove a member whose role has permissions you don't have."
# ── MEM-1 list ────────────────────────────────────────────────────────────────


async def list_members(
    # gettingprohject fform the dependency
    session: AsyncSession,
    project: Project,
    *,
    q: str | None,
    page: PageParams,
) -> Page[MemberOut]:
    rows, pagination = await member_repository.list_members(
        session,
        organization_id=project.organization_id,
        project_id=project.id,
        q=q,
        page=page,
    )
    items = [
        _item(user, role, project_scope=row.project_id is not None) for row, user, role in rows
    ]
    return Page[MemberOut](items=items, pagination=pagination)


# ── MEM-2 add ─────────────────────────────────────────────────────────────────


async def add_member(
    session: AsyncSession,
    project: Project,
    data: AddMemberRequest,
    *,
    caller_id: int,
    caller_permissions: Permissions,
) -> MemberOut:
    if data.user_id == caller_id:
        raise SelfLockoutError("You cannot give yourself a project role.")
    user = await user_repository.get_in_organization(session, project.organization_id, data.user_id)
    if user is None or not user.is_active:
        raise InvalidReferenceError("user_id", _UNKNOWN_USER)
    role = await _role(session, project.organization_id, data.role_id)
    await _check_can_grant(session, role.id, caller_permissions, _STRONGER_ROLE)
    try:
        # A savepoint: a refused insert undoes only itself, so the objects
        # already loaded in this session stay usable.
        async with session.begin_nested():
            await member_repository.add(
                session, project_id=project.id, user_id=user.id, role_id=role.id
            )
    except IntegrityError as exc:
        # Two simultaneous adds: the unique constraint lets exactly one win.
        if constraint_name(exc) == "uq_user_roles_user_id_project_id":
            raise AlreadyMemberError() from exc
        raise InvalidReferenceError("role_id", _UNKNOWN_ROLE) from exc  # role just deleted
    await session.commit()
    return _item(user, role, project_scope=True)


# ── MEM-3 change role ─────────────────────────────────────────────────────────


async def change_role(
    session: AsyncSession,
    project: Project,
    user_id: int,
    data: ChangeMemberRoleRequest,
    *,
    caller_id: int,
    caller_permissions: Permissions,
) -> MemberOut:
    """Only the project role can be changed here; org-wide roles are USR-6's."""
    if user_id == caller_id:
        raise SelfLockoutError("You cannot change your own project role.")
    role = await _role(session, project.organization_id, data.role_id)
    await _check_can_grant(session, role.id, caller_permissions, _STRONGER_ROLE)
    user = await user_repository.get_in_organization(session, project.organization_id, user_id)
    if user is None:  # another organization's user can't have a role here
        raise NotFoundError("Member")
    try:
        async with session.begin_nested():
            changed = await member_repository.change_role(
                session, project_id=project.id, user_id=user_id, role_id=role.id
            )
    except IntegrityError as exc:  # the role was deleted a moment ago
        raise InvalidReferenceError("role_id", _UNKNOWN_ROLE) from exc
    if not changed:  # no project role (an org-wide role alone isn't changed here)
        raise NotFoundError("Member")
    await session.commit()
    return _item(user, role, project_scope=True)


# ── MEM-4 remove ──────────────────────────────────────────────────────────────


async def remove_member(
    session: AsyncSession,
    project: Project,
    user_id: int,
    *,
    caller_id: int,
    caller_permissions: Permissions,
) -> None:
    """Remove the project role. If that ends the user's access to the project
    (no org-wide role), also unassign their tasks here and take them out of its
    teams, in the same transaction (A-7). With an org-wide role they keep
    access, so their tasks and teams stay."""
    if user_id == caller_id:
        raise SelfLockoutError("You cannot remove yourself from the project.")
    role_id = await member_repository.project_role_id_for_update(
        session, project_id=project.id, user_id=user_id
    )
    if role_id is None:
        raise NotFoundError("Member")
    await _check_can_grant(session, role_id, caller_permissions, _STRONGER_MEMBER)
    await member_repository.remove(session, project_id=project.id, user_id=user_id)
    if await role_repository.get_org_role(session, user_id) is None:  # access is gone
        await member_repository.unassign_tasks(session, project_id=project.id, user_id=user_id)
        await member_repository.remove_from_teams(session, project_id=project.id, user_id=user_id)
    await session.commit()


async def _role(session: AsyncSession, organization_id: int, role_id: int) -> Role:
    role = await role_repository.get_in_organization(session, organization_id, role_id)
    if role is None:  # unknown, or another organization's role: same answer
        raise InvalidReferenceError("role_id", _UNKNOWN_ROLE)
    return role


def _item(user: User, role: Role, *, project_scope: bool) -> MemberOut:
    return MemberOut(
        user=UserRef(id=user.id, name=user.name),
        role=RoleRef(id=role.id, name=role.name),
        scope="project" if project_scope else "organization",
    )


async def _check_can_grant(
    session: AsyncSession, role_id: int, caller: Permissions, message: str
) -> None:
    """No escalation: every project permission the role gives, the caller must
    have too. Org-wide permissions are skipped: a project role can't grant them."""
    for row in await role_repository.permission_rows(session, role_id):
        feature = Feature(row.feature)
        for action in Action:
            if (
                getattr(row, action.column)
                and not is_org_scoped(feature, action)
                and not caller.allows(feature, action)
            ):
                raise PermissionDeniedError(message)
