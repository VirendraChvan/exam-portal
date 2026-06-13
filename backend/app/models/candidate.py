import uuid
from datetime import datetime
from sqlalchemy import String, Integer, ForeignKey, DateTime, func, Table, Column
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

# M2M: group_candidates association table
group_candidates = Table(
    "group_candidates",
    Base.metadata,
    Column("group_id", String(36), ForeignKey("student_groups.id", ondelete="CASCADE"), primary_key=True),
    Column("candidate_id", String(36), ForeignKey("candidates.id", ondelete="CASCADE"), primary_key=True),
)

# M2M: group_schedules association table
group_schedules = Table(
    "group_schedules",
    Base.metadata,
    Column("group_id", String(36), ForeignKey("student_groups.id", ondelete="CASCADE"), primary_key=True),
    Column("schedule_id", String(36), ForeignKey("exam_schedules.id", ondelete="CASCADE"), primary_key=True),
)


class Candidate(Base):
    __tablename__ = "candidates"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email_id: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name_of_cand: Mapped[str] = mapped_column(String(255), nullable=False)
    roll_no: Mapped[int] = mapped_column(Integer, nullable=False)
    created_by: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    photo: Mapped[str] = mapped_column(String(500), nullable=False, default="uploads/default_candidate.png")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # M2M with student groups
    groups: Mapped[list["StudentGroup"]] = relationship(
        "StudentGroup",
        secondary=group_candidates,
        back_populates="candidates",
    )
