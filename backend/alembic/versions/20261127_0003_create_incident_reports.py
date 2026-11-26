"""Create incident_reports table

Revision ID: 20261127_0003
Revises: 20261127_0002
Create Date: 2026-11-27

"""

from collections.abc import Sequence

import geoalchemy2
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "20261127_0003"
down_revision: str | None = "20261127_0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "incident_reports",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("reporter_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "location",
            geoalchemy2.types.Geography(
                geometry_type="POINT",
                srid=4326,
                from_text="ST_GeogFromText",
                name="geography",
                nullable=False,
            ),
            nullable=False,
        ),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("category", sa.String(length=48), nullable=False),
        sa.Column("severity", sa.Integer(), nullable=False),
        sa.Column("moderation_status", sa.String(length=24), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["reporter_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_incident_reports_category"), "incident_reports", ["category"], unique=False
    )
    op.create_index(
        op.f("ix_incident_reports_moderation_status"),
        "incident_reports",
        ["moderation_status"],
        unique=False,
    )
    op.create_index(
        op.f("ix_incident_reports_reporter_id"), "incident_reports", ["reporter_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_incident_reports_reporter_id"), table_name="incident_reports")
    op.drop_index(op.f("ix_incident_reports_moderation_status"), table_name="incident_reports")
    op.drop_index(op.f("ix_incident_reports_category"), table_name="incident_reports")
    op.drop_table("incident_reports")
