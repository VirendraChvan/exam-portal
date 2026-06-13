import uuid
from datetime import datetime
from sqlalchemy import String, ForeignKey, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base
from app.models.candidate import group_candidates, group_schedules


class Supervisor(Base):
    __tablename__ = "supervisors"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email_id: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name_of_sv: Mapped[str] = mapped_column(String(255), nullable=False)
    org_name: Mapped[str] = mapped_column(String(255), nullable=False)
    created_by: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    contact_number: Mapped[str] = mapped_column(String(30), nullable=False)
    photo: Mapped[str] = mapped_column(String(500), nullable=False, default="uploads/default_supervisor.png")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    exam_schedules: Mapped[list["ExamSchedule"]] = relationship(
        "ExamSchedule", back_populates="supervisor", cascade="all, delete-orphan"
    )
    student_groups: Mapped[list["StudentGroup"]] = relationship(
        "StudentGroup", back_populates="supervisor", cascade="all, delete-orphan"
    )


class ExamSchedule(Base):
    __tablename__ = "exam_schedules"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    supervisor_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("supervisors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    schedule_name: Mapped[str] = mapped_column(String(255), nullable=False)
    scheduled_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    exam_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True)
    camera_status: Mapped[str] = mapped_column(String(20), nullable=False, default="off")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    supervisor: Mapped["Supervisor"] = relationship("Supervisor", back_populates="exam_schedules")
    exam: Mapped["Exam | None"] = relationship("Exam")  # type: ignore[name-defined]
    groups: Mapped[list["StudentGroup"]] = relationship(
        "StudentGroup",
        secondary=group_schedules,
        back_populates="schedules",
    )


class StudentGroup(Base):
    __tablename__ = "student_groups"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    supervisor_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("supervisors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    group_name: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    supervisor: Mapped["Supervisor"] = relationship("Supervisor", back_populates="student_groups")
    candidates: Mapped[list["Candidate"]] = relationship(
        "Candidate",
        secondary=group_candidates,
        back_populates="groups",
    )
    schedules: Mapped[list["ExamSchedule"]] = relationship(
        "ExamSchedule",
        secondary=group_schedules,
        back_populates="groups",
    )


# Import Exam model to resolve forward refs
from app.models.exam import Exam  # noqa: E402, F401
