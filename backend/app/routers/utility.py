"""
Utility Router — /exam
General exam access utilities.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.exam import Exam, Question

router = APIRouter(prefix="/exam", tags=["Utility"])


@router.get("/")
async def get_all_exams(db: AsyncSession = Depends(get_db)):
    """Fetches all exam documents (for administrative review)."""
    result = await db.execute(
        select(Exam).options(selectinload(Exam.questions)).order_by(Exam.created_at.desc())
    )
    exams = result.scalars().all()
    return [
        {
            "id": e.id,
            "exam_title": e.exam_title,
            "exam_desc": e.exam_desc,
            "exam_lang": e.exam_lang,
            "exam_duration": e.exam_duration,
            "mark_per_que": e.mark_per_que,
            "created_by": e.created_by,
            "created_at": e.created_at,
            "question_count": len(e.questions),
        }
        for e in exams
    ]


@router.get("/{id}")
async def get_exam_by_id(id: str, db: AsyncSession = Depends(get_db)):
    """
    Fetches a single exam by its ID including all questions WITH correct answers.
    NOTE: This endpoint returns correct answers — used server-side only.
    The candidate exam flow uses /Candidate-exam/GetExamQuestions which strips answers.
    """
    result = await db.execute(
        select(Exam).where(Exam.id == id).options(selectinload(Exam.questions))
    )
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    return {
        "id": exam.id,
        "exam_title": exam.exam_title,
        "exam_desc": exam.exam_desc,
        "exam_lang": exam.exam_lang,
        "exam_duration": exam.exam_duration,
        "mark_per_que": exam.mark_per_que,
        "created_by": exam.created_by,
        "created_at": exam.created_at,
        "questions": [
            {
                "id": q.id,
                "question": q.question,
                "que_trans": q.que_trans,
                "option1": q.option1,
                "option2": q.option2,
                "option3": q.option3,
                "option4": q.option4,
                "option1t": q.option1t,
                "option2t": q.option2t,
                "option3t": q.option3t,
                "option4t": q.option4t,
                "ans": q.ans,
                "photo": q.photo,
            }
            for q in exam.questions
        ],
    }
