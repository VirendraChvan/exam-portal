"""
Super Admin Router — /ManageSV
Admin-level supervisor management with cascading deletion.
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, func
from sqlalchemy.orm import selectinload
from typing import Optional

from app.database import get_db
from app.models.user import User
from app.models.supervisor import Supervisor
from app.models.candidate import Candidate
from app.models.exam import Exam, Question
from app.models.result import Result
from app.utils.security import hash_password, validate_password_strength
from app.utils.file_utils import save_upload_file, safe_delete_file
from app.services.email_service import send_supervisor_welcome_email

router = APIRouter(prefix="/ManageSV", tags=["Super Admin"])


@router.get("/SV-list/{createdby}")
async def get_supervisor_list(createdby: str, db: AsyncSession = Depends(get_db)):
    """
    Fetches all supervisors created by the Admin plus total candidate count platform-wide.
    """
    # Count all candidates across the platform
    count_result = await db.execute(select(func.count()).select_from(Candidate))
    candidate_count = count_result.scalar() or 0

    # Get supervisor list
    sv_result = await db.execute(
        select(Supervisor).where(Supervisor.created_by == createdby.lower())
        .order_by(Supervisor.created_at.desc())
    )
    supervisors = sv_result.scalars().all()

    return {
        "Sv_list": [
            {
                "id": sv.id,
                "email_id": sv.email_id,
                "name_of_sv": sv.name_of_sv,
                "org_name": sv.org_name,
                "contact_number": sv.contact_number,
                "photo": sv.photo,
                "created_by": sv.created_by,
                "created_at": sv.created_at,
            }
            for sv in supervisors
        ],
        "candidateCount": candidate_count,
        "supervisorCount": len(supervisors),
    }


@router.post("/SV-create", status_code=status.HTTP_201_CREATED)
async def create_supervisor(
    EmailId: str = Form(...),
    Password: str = Form(...),
    createdby: str = Form(...),
    nameofuser: str = Form(...),
    org: str = Form(...),
    ContactNumber: str = Form(...),
    photo: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
):
    """Creates a new supervisor account. Called by Admin only."""
    email_lower = EmailId.lower().strip()

    # Check email uniqueness
    existing = await db.execute(select(User).where(User.email_id == email_lower))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=500, detail="This Email Is Already Used")

    if not validate_password_strength(Password):
        raise HTTPException(
            status_code=500,
            detail="Password must be at least 6 characters, include a letter, a number, and a symbol.",
        )

    photo_path = None
    if photo and photo.filename:
        try:
            photo_path = await save_upload_file(photo, subfolder="photos")
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    hashed_pw = hash_password(Password)

    new_user = User(email_id=email_lower, password=hashed_pw, user_type="Supervisor")
    db.add(new_user)
    await db.flush()

    new_sv = Supervisor(
        email_id=email_lower,
        name_of_sv=nameofuser,
        org_name=org,
        created_by=createdby.lower(),
        contact_number=ContactNumber,
        photo=photo_path or "uploads/default_supervisor.png",
    )
    db.add(new_sv)
    await db.commit()
    await db.refresh(new_sv)

    await send_supervisor_welcome_email(nameofuser, email_lower, Password, org)

    return {
        "message": "Supervisor Created Successfully",
        "newSv": {
            "id": new_sv.id,
            "email_id": new_sv.email_id,
            "name_of_sv": new_sv.name_of_sv,
            "org_name": new_sv.org_name,
            "contact_number": new_sv.contact_number,
            "photo": new_sv.photo,
            "created_by": new_sv.created_by,
        },
    }


@router.delete("/SV-delete/{emailID}")
async def delete_supervisor(emailID: str, db: AsyncSession = Depends(get_db)):
    """
    Cascading deletion of a supervisor and ALL associated data:
    - Supervisor User login record
    - Supervisor profile record + photo
    - All Exams + question photos
    - All Candidates + their User records + photos
    - All Results for this supervisor
    """
    email = emailID.lower()

    # Find supervisor
    sv_result = await db.execute(
        select(Supervisor)
        .where(Supervisor.email_id == email)
        .options(selectinload(Supervisor.exam_schedules), selectinload(Supervisor.student_groups))
    )
    sv = sv_result.scalar_one_or_none()
    if not sv:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    # 1. Delete supervisor photo
    safe_delete_file(sv.photo)

    # 2. Find and delete all exams + question photos
    exams_result = await db.execute(
        select(Exam).where(Exam.created_by == email).options(selectinload(Exam.questions))
    )
    exams = exams_result.scalars().all()
    for exam in exams:
        for q in exam.questions:
            if q.photo:
                safe_delete_file(q.photo)
        await db.delete(exam)

    # 3. Find all candidates created by this supervisor
    cands_result = await db.execute(
        select(Candidate).where(Candidate.created_by == email)
    )
    candidates = cands_result.scalars().all()
    deleted_candidates_count = len(candidates)

    for cand in candidates:
        safe_delete_file(cand.photo)
        # Delete User login record for candidate
        await db.execute(delete(User).where(User.email_id == cand.email_id))
        await db.delete(cand)

    # 4. Delete all results
    await db.execute(delete(Result).where(Result.sv_email_id == email))

    # 5. Delete supervisor profile
    await db.delete(sv)

    # 6. Delete supervisor User login record
    await db.execute(delete(User).where(User.email_id == email))

    await db.commit()

    return {
        "message": "Supervisor, user, exams, candidates, and their users/photos deleted successfully",
        "deletedCandidatesCount": deleted_candidates_count,
    }
