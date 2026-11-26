"""Create users and guardian_links tables

Revision ID: 20261127_0001
Revises:
Create Date: 2026-11-27

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "20261127_0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("phone_e164", sa.String(length=20), nullable=True),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False),
        sa.Column("preferred_lang", sa.String(length=16), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)
    op.create_index(op.f("ix_users_phone_e164"), "users", ["phone_e164"], unique=True)

    op.create_table(
        "guardian_links",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("guardian_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("can_view_live_location", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["guardian_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "guardian_user_id", name="uq_guardian_links_user_guardian"),
    )
    op.create_index(
        op.f("ix_guardian_links_guardian_user_id"),
        "guardian_links",
        ["guardian_user_id"],
        unique=False,
    )
    op.create_index(op.f("ix_guardian_links_user_id"), "guardian_links", ["user_id"], unique=False)
    op.create_index(
        "ix_guardian_links_user_guardian",
        "guardian_links",
        ["user_id", "guardian_user_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_guardian_links_user_guardian", table_name="guardian_links")
    op.drop_index(op.f("ix_guardian_links_user_id"), table_name="guardian_links")
    op.drop_index(op.f("ix_guardian_links_guardian_user_id"), table_name="guardian_links")
    op.drop_table("guardian_links")
    op.drop_index(op.f("ix_users_phone_e164"), table_name="users")
    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_table("users")
