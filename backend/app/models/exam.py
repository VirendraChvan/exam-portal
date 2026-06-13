import uuid
from datetime import datetime
from sqlalchemy import String, Integer, Float, ForeignKey, DateTime, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Exam(Base):
    __tablename__ = "exams"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    exam_title: Mapped[str] = mapped_column(String(255), nullable=False, default="Untitled Exam")
    exam_desc: Mapped[str] = mapped_column(Text, nullable=False, default="No Description Provided")
    exam_lang: Mapped[str] = mapped_column(String(100), nullable=False, default="Not Provided")
    exam_duration: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    mark_per_que: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    created_by: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    questions: Mapped[list["Question"]] = relationship(
        "Question", back_populates="exam", cascade="all, delete-orphan", order_by="Question.created_at"
    )


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    exam_id: Mapped[str] = mapped_column(String(36), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True)

    question: Mapped[str] = mapped_column(Text, nullable=False)
    que_trans: Mapped[str] = mapped_column(Text, nullable=False)
    option1: Mapped[str] = mapped_column(Text, nullable=False)
    option2: Mapped[str] = mapped_column(Text, nullable=False)
    option3: Mapped[str] = mapped_column(Text, nullable=False)
    option4: Mapped[str] = mapped_column(Text, nullable=False)
    option1t: Mapped[str] = mapped_column(Text, nullable=False)
    option2t: Mapped[str] = mapped_column(Text, nullable=False)
    option3t: Mapped[str] = mapped_column(Text, nullable=False)
    option4t: Mapped[str] = mapped_column(Text, nullable=False)
    ans: Mapped[str] = mapped_column(String(50), nullable=False)
    photo: Mapped[str | None] = mapped_column(String(500), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    exam: Mapped["Exam"] = relationship("Exam", back_populates="questions")
