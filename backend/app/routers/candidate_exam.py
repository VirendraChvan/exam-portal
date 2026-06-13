"""
Candidate Exam Router — /Candidate-exam
Handles candidate schedule fetching and exam submission (the most critical API).
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from app.database import get_db
from app.models.candidate import Candidate
from app.models.supervisor import Supervisor, ExamSchedule, StudentGroup
from app.models.exam import Exam, Question
from app.models.result import Result, ResultCandidate, ResultQuestion
from app.utils.redis_utils import get_cached_questions, cache_exam_questions

router = APIRouter(prefix="/Candidate-exam", tags=["Candidate Exam"])


@router.get("/GetOnlyCandidateData/{emailId}")
async def get_candidate_data(emailId: str, db: AsyncSession = Depends(get_db)):
    """Fetches just the candidate's profile data without schedule information."""
    result = await db.execute(select(Candidate).where(Candidate.email_id == emailId.lower()))
    cand = result.scalar_one_or_none()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found")

    return {
        "id": cand.id,
        "email_id": cand.email_id,
        "name_of_cand": cand.name_of_cand,
        "roll_no": cand.roll_no,
        "photo": cand.photo,
        "created_by": cand.created_by,
    }


@router.get("/GetScheduleExam/{emailId}")
async def get_schedule_exam(emailId: str, db: AsyncSession = Depends(get_db)):
    """
    Fetches all scheduled exams for a candidate along with their completion status.
    This is the primary data source for the Candidate Exam Home page.
    
    Workflow:
    1. Find the candidate
    2. Find the supervisor who created this candidate
    3. Find which groups the candidate belongs to
    4. Collect all schedule IDs from those groups
    5. Filter schedules assigned to this candidate
    6. Check result records to determine Pending/Completed status
    7. Return candidate data, schedules with status, and exam metadata
    """
    email = emailId.lower()

    # 1. Find candidate
    cand_result = await db.execute(
        select(Candidate)
        .where(Candidate.email_id == email)
        .options(selectinload(Candidate.groups).selectinload(StudentGroup.schedules))
    )
    candidate = cand_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    # 2. Find supervisor
    sv_result = await db.execute(
        select(Supervisor)
        .where(Supervisor.email_id == candidate.created_by)
        .options(
            selectinload(Supervisor.exam_schedules).selectinload(ExamSchedule.exam),
            selectinload(Supervisor.exam_schedules).selectinload(ExamSchedule.groups),
        )
    )
    supervisor = sv_result.scalar_one_or_none()
    if not supervisor:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    # 3. Collect schedule IDs from candidate's groups
    candidate_schedule_ids: set[str] = set()
    for group in candidate.groups:
        for schedule in group.schedules:
            candidate_schedule_ids.add(schedule.id)

    # 4. Filter supervisor's schedules to those the candidate is in
    assigned_schedules = [
        s for s in supervisor.exam_schedules
        if s.id in candidate_schedule_ids
    ]

    # 5. Find which schedules already have results for this candidate
    completed_schedule_ids: set[str] = set()
    if assigned_schedules:
        for s in assigned_schedules:
            result_check = await db.execute(
                select(Result).where(Result.schedule_id == s.id)
            )
            result_doc = result_check.scalar_one_or_none()
            if result_doc:
                # Check if this candidate has already submitted
                cand_result_check = await db.execute(
                    select(ResultCandidate)
                    .where(
                        ResultCandidate.result_id == result_doc.id,
                        ResultCandidate.email_id == email,
                    )
                )
                if cand_result_check.scalar_one_or_none():
                    completed_schedule_ids.add(s.id)

    # 6. Build schedule list with status
    sv_schedules = []
    exam_ids = set()
    for s in assigned_schedules:
        exam_ids.add(s.exam_id)
        sv_schedules.append({
            "id": s.id,
            "schedule_name": s.schedule_name,
            "scheduled_time": s.scheduled_time,
            "exam_id": s.exam_id,
            "camera_status": s.camera_status,
            "status": "Completed" if s.id in completed_schedule_ids else "Pending",
            "exam": {
                "id": s.exam.id,
                "exam_title": s.exam.exam_title,
                "exam_lang": s.exam.exam_lang,
                "exam_duration": s.exam.exam_duration,
                "mark_per_que": s.exam.mark_per_que,
            } if s.exam else None,
        })

    return {
        "candidatedata": {
            "id": candidate.id,
            "email_id": candidate.email_id,
            "name_of_cand": candidate.name_of_cand,
            "roll_no": candidate.roll_no,
            "photo": candidate.photo,
        },
        "svSchedule": sv_schedules,
    }


class SubmittedQuestionInput(BaseModel):
    questionID: str
    givenAns: Optional[str] = None


class ExamSubmitRequest(BaseModel):
    candEID: str
    ScheduleID: str
    questions: List[SubmittedQuestionInput]
    scheduleName: str
    scheduledTime: datetime
    MarkPerQue: float
    examTitle: str
    examId: str


@router.post("/SubmitExam", status_code=status.HTTP_200_OK)
async def submit_exam(body: ExamSubmitRequest, db: AsyncSession = Depends(get_db)):
    """
    The most critical API — processes and stores an exam submission.
    
    Business Rules:
    - Total marks = MarkPerQue × questions.length
    - Marks scored = correctly matched answers × MarkPerQue
    - Unanswered questions (givenAns=null) count as incorrect
    - A candidate can only submit once per schedule (enforced server-side)
    """
    email = body.candEID.lower()

    # 1. Find candidate
    cand_result = await db.execute(select(Candidate).where(Candidate.email_id == email))
    candidate = cand_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    # 2. Find supervisor
    sv_result = await db.execute(
        select(Supervisor)
        .where(Supervisor.email_id == candidate.created_by)
        .options(selectinload(Supervisor.exam_schedules))
    )
    supervisor = sv_result.scalar_one_or_none()
    if not supervisor:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    # 3. Locate the schedule
    schedule = next((s for s in supervisor.exam_schedules if s.id == body.ScheduleID), None)
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")

    # 4. Fetch original exam with correct answers
    exam_result = await db.execute(
        select(Exam)
        .where(Exam.id == body.examId)
        .options(selectinload(Exam.questions))
    )
    exam = exam_result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    # 5. Build answer map: questionID → correct answer
    answer_map: dict[str, str] = {q.id: q.ans for q in exam.questions}
    question_detail_map: dict[str, Question] = {q.id: q for q in exam.questions}

    # 6. Grade the submission
    correct_count = 0
    for submitted_q in body.questions:
        correct_ans = answer_map.get(submitted_q.questionID)
        if correct_ans and submitted_q.givenAns and submitted_q.givenAns == correct_ans:
            correct_count += 1

    marks_scored = correct_count * body.MarkPerQue
    total_marks = len(body.questions) * body.MarkPerQue

    # 7. Find or create result document for this schedule
    result_check = await db.execute(
        select(Result).where(Result.schedule_id == body.ScheduleID)
        .options(selectinload(Result.cand_data))
    )
    result_doc = result_check.scalar_one_or_none()

    if result_doc:
        # Check duplicate submission
        already_submitted = any(c.email_id == email for c in result_doc.cand_data)
        if already_submitted:
            raise HTTPException(status_code=400, detail="Exam is already submitted")
    else:
        # Create new result document
        result_doc = Result(
            schedule_id=body.ScheduleID,
            schedule_name=body.scheduleName,
            scheduled_time=body.scheduledTime,
            exam_title=body.examTitle,
            total_marks=total_marks,
            sv_email_id=supervisor.email_id,
        )
        db.add(result_doc)
        await db.flush()

    # 8. Create result candidate entry
    result_candidate = ResultCandidate(
        result_id=result_doc.id,
        email_id=email,
        name_of_cand=candidate.name_of_cand,
        roll_no=candidate.roll_no,
        marks=marks_scored,
    )
    db.add(result_candidate)
    await db.flush()

    # 9. Save per-question breakdown
    for submitted_q in body.questions:
        q_detail = question_detail_map.get(submitted_q.questionID)
        if q_detail:
            rq = ResultQuestion(
                result_candidate_id=result_candidate.id,
                question_id=submitted_q.questionID,
                question=q_detail.question,
                option1=q_detail.option1,
                option2=q_detail.option2,
                option3=q_detail.option3,
                option4=q_detail.option4,
                correct_ans=q_detail.ans,
                given_ans=submitted_q.givenAns,
            )
            db.add(rq)

    await db.commit()

    return {"message": "Exam submitted successfully"}


@router.get("/check-submission/{scheduleId}/{emailId}")
async def check_submission_status(scheduleId: str, emailId: str, db: AsyncSession = Depends(get_db)):
    """
    Check if a candidate has already submitted a specific exam schedule.
    Used by ExamDisplay to detect URL-direct access to a submitted exam.
    """
    email = emailId.lower()
    result_check = await db.execute(
        select(Result).where(Result.schedule_id == scheduleId)
    )
    result_doc = result_check.scalar_one_or_none()
    if not result_doc:
        return {"submitted": False}

    cand_check = await db.execute(
        select(ResultCandidate).where(
            ResultCandidate.result_id == result_doc.id,
            ResultCandidate.email_id == email,
        )
    )
    already_submitted = cand_check.scalar_one_or_none() is not None
    return {"submitted": already_submitted}


@router.get("/GetExamQuestions/{examId}")
async def get_exam_questions_for_candidate(examId: str, db: AsyncSession = Depends(get_db)):
    """
    Fetches exam questions WITHOUT the correct answer (ans field stripped).
    Tries Redis cache first; falls back to PostgreSQL and then populates cache.
    """
    # 1. Try Redis cache
    cached = await get_cached_questions(examId)
    if cached is not None:
        exam_result = await db.execute(select(Exam).where(Exam.id == examId))
        exam = exam_result.scalar_one_or_none()
        if not exam:
            raise HTTPException(status_code=404, detail="Exam not found")
        return {
            "id": exam.id,
            "exam_title": exam.exam_title,
            "exam_lang": exam.exam_lang,
            "exam_duration": exam.exam_duration,
            "mark_per_que": exam.mark_per_que,
            "questions": cached,
        }

    # 2. Fallback to DB
    result = await db.execute(
        select(Exam)
        .where(Exam.id == examId)
        .options(selectinload(Exam.questions))
    )
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    # Strip correct answers and add givenAns placeholder
    questions_public = [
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
            "photo": q.photo,
            "given_ans": None,
        }
        for q in exam.questions
    ]

    # 3. Populate cache for next access (fire-and-forget)
    await cache_exam_questions(examId, questions_public)

    return {
        "id": exam.id,
        "exam_title": exam.exam_title,
        "exam_lang": exam.exam_lang,
        "exam_duration": exam.exam_duration,
        "mark_per_que": exam.mark_per_que,
        "questions": questions_public,
    }
