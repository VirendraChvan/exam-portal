"""
Result Management Router — /ManageResult
View and delete exam result records for supervisors.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.result import Result, ResultCandidate, ResultQuestion

router = APIRouter(prefix="/ManageResult", tags=["Result Management"])


@router.get("/{emailID}")
async def get_results(emailID: str, db: AsyncSession = Depends(get_db)):
    """Fetches all result records for a supervisor, sorted newest first."""
    result = await db.execute(
        select(Result)
        .where(Result.sv_email_id == emailID.lower())
        .options(selectinload(Result.cand_data))
        .order_by(Result.created_at.desc())
    )
    results = result.scalars().all()

    return [
        {
            "id": r.id,
            "schedule_id": r.schedule_id,
            "schedule_name": r.schedule_name,
            "scheduled_time": r.scheduled_time,
            "exam_title": r.exam_title,
            "total_marks": r.total_marks,
            "sv_email_id": r.sv_email_id,
            "created_at": r.created_at,
            "candidate_count": len(r.cand_data),
        }
        for r in results
    ]


@router.get("/detail/{resultID}")
async def get_result_detail(resultID: str, db: AsyncSession = Depends(get_db)):
    """Fetches a single result with all candidate data and Q&A breakdowns."""
    result = await db.execute(
        select(Result)
        .where(Result.id == resultID)
        .options(
            selectinload(Result.cand_data).selectinload(ResultCandidate.submitted_questions)
        )
    )
    r = result.scalar_one_or_none()
    if not r:
        raise HTTPException(status_code=404, detail="Result not found")

    return {
        "id": r.id,
        "schedule_id": r.schedule_id,
        "schedule_name": r.schedule_name,
        "scheduled_time": r.scheduled_time,
        "exam_title": r.exam_title,
        "total_marks": r.total_marks,
        "sv_email_id": r.sv_email_id,
        "created_at": r.created_at,
        "cand_data": [
            {
                "id": c.id,
                "email_id": c.email_id,
                "name_of_cand": c.name_of_cand,
                "roll_no": c.roll_no,
                "marks": c.marks,
                "submitted_at": c.submitted_at,
                "submitted_questions": [
                    {
                        "id": q.id,
                        "question_id": q.question_id,
                        "question": q.question,
                        "option1": q.option1,
                        "option2": q.option2,
                        "option3": q.option3,
                        "option4": q.option4,
                        "correct_ans": q.correct_ans,
                        "given_ans": q.given_ans,
                    }
                    for q in c.submitted_questions
                ],
            }
            for c in r.cand_data
        ],
    }


@router.delete("/DeleteResult/{resultID}")
async def delete_result(resultID: str, db: AsyncSession = Depends(get_db)):
    """Permanently deletes a result record."""
    result = await db.execute(select(Result).where(Result.id == resultID))
    r = result.scalar_one_or_none()
    if not r:
        raise HTTPException(status_code=404, detail="Result not found")

    await db.delete(r)
    await db.commit()

    return {"message": "Result deleted successfully"}
