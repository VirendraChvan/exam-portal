import uuid
from datetime import datetime
from sqlalchemy import String, Integer, Float, ForeignKey, DateTime, Text, func, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Result(Base):
    __tablename__ = "results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    schedule_id: Mapped[str] = mapped_column(String(36), unique=True, nullable=False, index=True)
    schedule_name: Mapped[str] = mapped_column(String(255), nullable=False)
    scheduled_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    exam_title: Mapped[str] = mapped_column(String(255), nullable=False)
    total_marks: Mapped[float] = mapped_column(Float, nullable=False)
    sv_email_id: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    cand_data: Mapped[list["ResultCandidate"]] = relationship(
        "ResultCandidate", back_populates="result", cascade="all, delete-orphan"
    )


class ResultCandidate(Base):
    __tablename__ = "result_candidates"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    result_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("results.id", ondelete="CASCADE"), nullable=False, index=True
    )
    email_id: Mapped[str] = mapped_column(String(255), nullable=False)
    name_of_cand: Mapped[str] = mapped_column(String(255), nullable=False)
    roll_no: Mapped[int] = mapped_column(Integer, nullable=False)
    marks: Mapped[float] = mapped_column(Float, nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    result: Mapped["Result"] = relationship("Result", back_populates="cand_data")
    submitted_questions: Mapped[list["ResultQuestion"]] = relationship(
        "ResultQuestion", back_populates="result_candidate", cascade="all, delete-orphan"
    )


class ResultQuestion(Base):
    __tablename__ = "result_questions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    result_candidate_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("result_candidates.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[str] = mapped_column(String(36), nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    option1: Mapped[str] = mapped_column(Text, nullable=False)
    option2: Mapped[str] = mapped_column(Text, nullable=False)
    option3: Mapped[str] = mapped_column(Text, nullable=False)
    option4: Mapped[str] = mapped_column(Text, nullable=False)
    correct_ans: Mapped[str] = mapped_column(String(50), nullable=False)
    given_ans: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # Relationships
    result_candidate: Mapped["ResultCandidate"] = relationship("ResultCandidate", back_populates="submitted_questions")
