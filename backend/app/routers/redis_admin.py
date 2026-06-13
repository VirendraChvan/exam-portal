"""
Redis Admin Router — /redis
Provides CRUD endpoints for managing the Redis exam question cache.
All endpoints are supervisor-level (authenticated).
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.exam import Exam, Question
from app.utils.redis_utils import (
    redis_status,
    get_all_cached_exam_ids,
    get_cached_questions,
    cache_exam_questions,
    invalidate_exam_cache,
)

router = APIRouter(prefix="/redis", tags=["Redis Cache Admin"])


@router.get("/status")
async def get_redis_status():
    """Check Redis connectivity and version info."""
    return await redis_status()


@router.get("/exams")
async def list_cached_exams():
    """List all exam IDs currently cached in Redis."""
    ids = await get_all_cached_exam_ids()
    return {"cached_exam_ids": ids, "count": len(ids)}


@router.get("/exam/{exam_id}")
async def get_cached_exam(exam_id: str):
    """Fetch cached questions for a specific exam from Redis."""
    data = await get_cached_questions(exam_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Exam not found in cache or Redis unavailable")
    return {"exam_id": exam_id, "question_count": len(data), "questions": data}


@router.delete("/exam/{exam_id}")
async def evict_exam_cache(exam_id: str):
    """Remove a specific exam's questions from the Redis cache."""
    result = await invalidate_exam_cache(exam_id)
    return {
        "exam_id": exam_id,
        "evicted": result,
        "message": "Cache cleared" if result else "Redis unavailable or key not found",
    }


@router.post("/exam/{exam_id}/refresh")
async def refresh_exam_cache(exam_id: str, db: AsyncSession = Depends(get_db)):
    """Re-populate Redis cache for an exam from the PostgreSQL database."""
    result = await db.execute(
        select(Exam)
        .where(Exam.id == exam_id)
        .options(selectinload(Exam.questions))
    )
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found in database")

    questions_data = [
        {
            "id": q.id,
            "exam_id": q.exam_id,
            "question": q.question,
            "que_trans": q.que_trans,
            "option1": q.option1, "option2": q.option2,
            "option3": q.option3, "option4": q.option4,
            "option1t": q.option1t, "option2t": q.option2t,
            "option3t": q.option3t, "option4t": q.option4t,
            "photo": q.photo,
            "given_ans": None,
        }
        for q in exam.questions
    ]

    cached = await cache_exam_questions(exam_id, questions_data)
    return {
        "exam_id": exam_id,
        "question_count": len(questions_data),
        "cached": cached,
        "message": "Cache refreshed from DB" if cached else "Redis unavailable — DB used directly",
    }
