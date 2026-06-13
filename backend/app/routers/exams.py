"""
Exam Management Router — /Manage-exam
Full CRUD for exams, questions, and bulk Excel upload.
"""
import os
import tempfile
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import Optional, List

from app.database import get_db
from app.models.exam import Exam, Question
from app.schemas.exam import ExamCreate, ExamUpdate, ExamResponse, QuestionResponse
from app.utils.file_utils import save_upload_file, safe_delete_file
from app.utils.excel_utils import parse_questions_from_excel
from app.middleware.auth import get_current_user

router = APIRouter(prefix="/Manage-exam", tags=["Exam Management"])


# ── Single exam by ID (used by ExamSettings page) ──
# NOTE: must be mounted separately in main.py as /exam/{examId} to avoid conflict
# with /{SvUser} route. Added as an extra route here for simplicity.


@router.get("/{SvUser}")
async def get_exams(SvUser: str, db: AsyncSession = Depends(get_db)):
    """Fetches all exams created by a specific supervisor."""
    result = await db.execute(
        select(Exam)
        .where(Exam.created_by == SvUser.lower())
        .options(selectinload(Exam.questions))
        .order_by(Exam.created_at.desc())
    )
    exams = result.scalars().all()
    if not exams:
        return []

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
            "questions": [
                {
                    "id": q.id,
                    "exam_id": q.exam_id,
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
                    "created_at": q.created_at,
                }
                for q in e.questions
            ],
        }
        for e in exams
    ]


@router.post("/AddExam", status_code=status.HTTP_201_CREATED)
async def add_exam(
    examTitle: str = Form(...),
    examDesc: str = Form(...),
    createdby: str = Form(...),
    db: AsyncSession = Depends(get_db),
):
    """Creates a new exam record with empty questions array."""
    # Uniqueness check: exam title must be unique per supervisor
    existing = await db.execute(
        select(Exam).where(
            Exam.exam_title == examTitle,
            Exam.created_by == createdby.lower()
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=400,
            detail=f"An exam named '{examTitle}' already exists. Please use a unique title."
        )

    new_exam = Exam(
        exam_title=examTitle,
        exam_desc=examDesc,
        created_by=createdby.lower(),
    )
    db.add(new_exam)
    await db.commit()
    await db.refresh(new_exam)

    return {
        "message": "Exam added successfully",
        "exam": {
            "id": new_exam.id,
            "exam_title": new_exam.exam_title,
            "exam_desc": new_exam.exam_desc,
            "exam_lang": new_exam.exam_lang,
            "exam_duration": new_exam.exam_duration,
            "mark_per_que": new_exam.mark_per_que,
            "created_by": new_exam.created_by,
            "created_at": new_exam.created_at,
            "question_count": 0,
        },
    }


@router.put("/update/{examId}")
async def update_exam(
    examId: str,
    examTitle: Optional[str] = Form(None),
    examDesc: Optional[str] = Form(None),
    examDuration: Optional[int] = Form(None),
    MarkPerQue: Optional[float] = Form(None),
    examlang: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
):
    """Updates the configurable settings of an existing exam."""
    result = await db.execute(select(Exam).where(Exam.id == examId))
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    if examTitle is not None:
        # Uniqueness check on title update (exclude self)
        dup = await db.execute(
            select(Exam).where(
                Exam.exam_title == examTitle,
                Exam.created_by == exam.created_by,
                Exam.id != examId,
            )
        )
        if dup.scalar_one_or_none():
            raise HTTPException(
                status_code=400,
                detail=f"An exam named '{examTitle}' already exists. Please use a unique title."
            )
        exam.exam_title = examTitle
    if examDesc is not None:
        exam.exam_desc = examDesc
    if examDuration is not None:
        exam.exam_duration = examDuration
    if MarkPerQue is not None:
        exam.mark_per_que = MarkPerQue
    if examlang is not None:
        exam.exam_lang = examlang

    await db.commit()
    await db.refresh(exam)

    return {
        "message": "Exam updated successfully",
        "exam": {
            "id": exam.id,
            "exam_title": exam.exam_title,
            "exam_desc": exam.exam_desc,
            "exam_lang": exam.exam_lang,
            "exam_duration": exam.exam_duration,
            "mark_per_que": exam.mark_per_que,
            "created_by": exam.created_by,
        },
    }


@router.delete("/delete-exam/{examId}")
async def delete_exam(examId: str, db: AsyncSession = Depends(get_db)):
    """Deletes an exam and all its associated question photo files."""
    result = await db.execute(
        select(Exam).where(Exam.id == examId).options(selectinload(Exam.questions))
    )
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    # Delete all question photos
    for q in exam.questions:
        if q.photo:
            safe_delete_file(q.photo)

    await db.delete(exam)
    await db.commit()

    return {"message": "Exam and associated images deleted successfully"}


@router.post("/{examId}/questions", status_code=status.HTTP_201_CREATED)
async def add_question(
    examId: str,
    question: str = Form(...),
    que_trans: str = Form(...),
    option1: str = Form(...),
    option2: str = Form(...),
    option3: str = Form(...),
    option4: str = Form(...),
    option1t: str = Form(...),
    option2t: str = Form(...),
    option3t: str = Form(...),
    option4t: str = Form(...),
    ans: str = Form(...),
    photo: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
):
    """Adds a single question to an exam."""
    result = await db.execute(select(Exam).where(Exam.id == examId))
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    photo_path = None
    if photo and photo.filename:
        try:
            photo_path = await save_upload_file(photo, subfolder="questions")
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    new_question = Question(
        exam_id=examId,
        question=question,
        que_trans=que_trans,
        option1=option1,
        option2=option2,
        option3=option3,
        option4=option4,
        option1t=option1t,
        option2t=option2t,
        option3t=option3t,
        option4t=option4t,
        ans=ans,
        photo=photo_path,
    )
    db.add(new_question)
    await db.commit()
    await db.refresh(new_question)

    return {
        "message": "Question added successfully",
        "newQue": {
            "id": new_question.id,
            "exam_id": new_question.exam_id,
            "question": new_question.question,
            "que_trans": new_question.que_trans,
            "option1": new_question.option1,
            "option2": new_question.option2,
            "option3": new_question.option3,
            "option4": new_question.option4,
            "option1t": new_question.option1t,
            "option2t": new_question.option2t,
            "option3t": new_question.option3t,
            "option4t": new_question.option4t,
            "ans": new_question.ans,
            "photo": new_question.photo,
        },
    }


@router.post("/{examId}/upload-csvQ", status_code=status.HTTP_201_CREATED)
async def upload_questions_excel(
    examId: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """Bulk-imports questions from an Excel (.xlsx) file."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded")

    result = await db.execute(select(Exam).where(Exam.id == examId))
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    # Save the Excel file temporarily
    content = await file.read()
    with tempfile.NamedTemporaryFile(delete=False, suffix=".xlsx") as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        questions_data = parse_questions_from_excel(tmp_path)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse Excel file: {str(e)}")
    finally:
        # Delete the temporary Excel file
        safe_delete_file(tmp_path)
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    added_questions = []
    for q_data in questions_data:
        new_q = Question(
            exam_id=examId,
            question=q_data["question"],
            que_trans=q_data.get("que_trans", ""),
            option1=q_data["option1"],
            option2=q_data["option2"],
            option3=q_data["option3"],
            option4=q_data["option4"],
            option1t=q_data.get("option1t", ""),
            option2t=q_data.get("option2t", ""),
            option3t=q_data.get("option3t", ""),
            option4t=q_data.get("option4t", ""),
            ans=q_data["ans"],
            photo=q_data.get("photo"),
        )
        db.add(new_q)
        added_questions.append(new_q)

    await db.commit()

    return {
        "message": "Excel data added successfully",
        "addedQuestions": [{"id": q.id, "question": q.question} for q in added_questions],
    }


@router.put("/update/{examId}/questions/{qid}")
async def update_question(
    examId: str,
    qid: str,
    question: Optional[str] = Form(None),
    que_trans: Optional[str] = Form(None),
    option1: Optional[str] = Form(None),
    option2: Optional[str] = Form(None),
    option3: Optional[str] = Form(None),
    option4: Optional[str] = Form(None),
    option1t: Optional[str] = Form(None),
    option2t: Optional[str] = Form(None),
    option3t: Optional[str] = Form(None),
    option4t: Optional[str] = Form(None),
    ans: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
):
    """Updates an existing question within an exam."""
    result = await db.execute(select(Question).where(Question.id == qid, Question.exam_id == examId))
    que = result.scalar_one_or_none()
    if not que:
        raise HTTPException(status_code=404, detail="Question not found")

    # Handle photo update
    if photo and photo.filename:
        old_photo = que.photo
        try:
            new_photo = await save_upload_file(photo, subfolder="questions")
            if old_photo:
                safe_delete_file(old_photo)
            que.photo = new_photo
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    # Update fields
    if question is not None:
        que.question = question
    if que_trans is not None:
        que.que_trans = que_trans
    if option1 is not None:
        que.option1 = option1
    if option2 is not None:
        que.option2 = option2
    if option3 is not None:
        que.option3 = option3
    if option4 is not None:
        que.option4 = option4
    if option1t is not None:
        que.option1t = option1t
    if option2t is not None:
        que.option2t = option2t
    if option3t is not None:
        que.option3t = option3t
    if option4t is not None:
        que.option4t = option4t
    if ans is not None:
        que.ans = ans

    await db.commit()
    await db.refresh(que)

    return {
        "message": "Question updated successfully",
        "updatedQuestion": {
            "id": que.id,
            "exam_id": que.exam_id,
            "question": que.question,
            "que_trans": que.que_trans,
            "option1": que.option1,
            "option2": que.option2,
            "option3": que.option3,
            "option4": que.option4,
            "option1t": que.option1t,
            "option2t": que.option2t,
            "option3t": que.option3t,
            "option4t": que.option4t,
            "ans": que.ans,
            "photo": que.photo,
        },
    }


@router.delete("/{examId}/{queId}")
async def delete_question(examId: str, queId: str, db: AsyncSession = Depends(get_db)):
    """Removes a single question from an exam."""
    result = await db.execute(
        select(Question).where(Question.id == queId, Question.exam_id == examId)
    )
    que = result.scalar_one_or_none()
    if not que:
        raise HTTPException(status_code=404, detail="Question not found")

    # Delete associated photo
    if que.photo:
        safe_delete_file(que.photo)

    await db.delete(que)
    await db.commit()

    return {"message": "Question and photo deleted successfully"}
