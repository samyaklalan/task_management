"""Request and response shapes for users (docs/api.md, USR-1 to USR-7).

Also defines the field types every user-related schema shares:
``PersonName`` (trimmed, 1-150 characters) and ``Email`` (valid, lowercased,
at most 254 characters). auth.py uses them too.

``password_hash`` never appears in any response: no response model here has
that field, so it can't be returned even by mistake.
"""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
)

from app.models.user import USER_EMAIL_MAX_LENGTH, USER_NAME_MAX_LENGTH
from app.schemas.common import Id, RequestModel, RoleRef

# ── Shared field types ────────────────────────────────────────────────────────

PersonName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=USER_NAME_MAX_LENGTH)
]

# Emails are stored lowercase (CHECK ck_users_email_lowercase), so "Asha@Acme.com"
# and "asha@acme.com" are the same account.
Email = Annotated[
    EmailStr,
    Field(max_length=USER_EMAIL_MAX_LENGTH),
    AfterValidator(str.lower),
]

UserSort = Literal["name", "email", "created_at"]


def _reject_null(value: object) -> object:
    """For optional PATCH fields: leaving a field out keeps it, but ``null`` is
    an error when the column can't be empty (section 1, "Partial updates")."""
    if value is None:
        raise ValueError("may be left out, but not set to null")
    return value


# ── Responses ─────────────────────────────────────────────────────────────────


class UserSummary(BaseModel):
    """The ``user`` object in the login response (AUTH-2)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str


class MeOrganization(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    slug: str


class ActionFlags(BaseModel):
    view: bool = False
    create: bool = False
    edit: bool = False
    delete: bool = False


class OrgPermissions(BaseModel):
    """The four organization-level features (section 5.1). All false when the
    user has no org-wide role."""

    organization: ActionFlags = ActionFlags()
    users: ActionFlags = ActionFlags()
    roles: ActionFlags = ActionFlags()
    projects: ActionFlags = ActionFlags()


class MeResponse(BaseModel):
    """USR-1 and USR-2."""

    id: int
    name: str
    email: str
    organization: MeOrganization
    org_role: RoleRef | None
    org_permissions: OrgPermissions


class UserOut(BaseModel):
    """One user in the administration list (USR-3, USR-4, USR-5)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    is_active: bool
    org_role: RoleRef | None
    created_at: datetime
    updated_at: datetime


class OrgRoleResponse(BaseModel):
    """USR-6."""

    user_id: int
    role: RoleRef


# ── Requests ──────────────────────────────────────────────────────────────────


class UpdateMeRequest(RequestModel):
    """USR-2. Only the display name can be changed here."""

    name: PersonName | None = None

    _not_null = field_validator("name")(_reject_null)


class CreateUserRequest(RequestModel):
    """USR-4. The new user sets their own password through the emailed link."""

    name: PersonName
    email: Email


class UpdateUserRequest(RequestModel):
    """USR-5. ``expected_updated_at`` is the ``updated_at`` the admin saw; if the
    user changed since then, the update is refused with ``409 stale_update``."""

    name: PersonName | None = None
    is_active: bool | None = None
    expected_updated_at: AwareDatetime

    _not_null = field_validator("name", "is_active")(_reject_null)


class SetOrgRoleRequest(RequestModel):
    """USR-6."""

    role_id: Id
