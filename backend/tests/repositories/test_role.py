from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Role, RolePermission, UserRole
from app.repositories import role as role_repository
from tests.factories import make_organization, make_role, make_user


async def test_role_repository_operations_are_scoped_to_organization(
    db_session: AsyncSession,
) -> None:
    other_org = await make_organization(db_session)
    role_org = await make_organization(db_session)
    role = await make_role(db_session, organization=role_org)
    user = await make_user(db_session, organization=role_org)

    permission = RolePermission(role_id=role.id, feature="tasks", view_perm=True)
    assignment = UserRole(user_id=user.id, role_id=role.id, project_id=None)
    db_session.add_all([permission, assignment])
    await db_session.flush()

    original_name = role.name
    original_updated_at = role.updated_at

    updated = await role_repository.update_if_unchanged(
        db_session,
        other_org.id,
        role.id,
        expected_updated_at=original_updated_at,
        values={"name": "Changed"},
    )
    assert updated is False

    replaced = await role_repository.replace_permissions(
        db_session,
        other_org.id,
        role.id,
        [{"feature": "tasks", "view_perm": False}],
    )
    assert replaced is False

    await role_repository.delete_role(db_session, other_org.id, role.id)

    assert (
        await role_repository.count_assignments(db_session, other_org.id, role.id) == 0
    )
    assert (
        await role_repository.count_assignments(db_session, role_org.id, role.id) == 1
    )

    stored_role = await db_session.scalar(select(Role).where(Role.id == role.id))
    stored_permission = await db_session.scalar(
        select(RolePermission).where(
            RolePermission.role_id == role.id,
            RolePermission.feature == "tasks",
        )
    )
    assert stored_role is not None
    assert stored_role.name == original_name
    assert stored_role.updated_at == original_updated_at
    assert stored_permission is not None
    assert stored_permission.view_perm is True
