import uuid
from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.user import User


class GuardianLink(Base):
    """Trusted guardian relationship linking a protected user to a guardian user."""

    __tablename__ = "guardian_links"
    __table_args__ = (
        UniqueConstraint("user_id", "guardian_user_id", name="uq_guardian_links_user_guardian"),
        Index("ix_guardian_links_user_guardian", "user_id", "guardian_user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    guardian_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(24), default="PENDING", nullable=False)
    can_view_live_location: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )

    user: Mapped[User] = relationship("User", foreign_keys=[user_id], lazy="selectin")
    guardian_user: Mapped[User] = relationship(
        "User", foreign_keys=[guardian_user_id], lazy="selectin"
    )
