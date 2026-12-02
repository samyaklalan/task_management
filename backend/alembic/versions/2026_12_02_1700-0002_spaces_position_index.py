"""spaces: index on (project_id, position)

The sidebar lists a project's spaces ORDER BY position, and creating a space
takes max(position) + 1 in that project; both read this index directly.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-02 17:00:00+00:00
"""

from collections.abc import Sequence

from alembic import op

# Revision identifiers, used by Alembic.
revision: str = "0002"
down_revision: str | Sequence[str] | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index(
        op.f("ix_spaces_project_id_position"),
        "spaces",
        ["project_id", "position"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_spaces_project_id_position"), table_name="spaces")
