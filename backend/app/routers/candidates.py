"""
Candidate Management Router — /Candidates
CRUD for candidates plus bulk Excel upload.
"""
import os
import tempfile
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from typing import Optional

from app.database import get_db
from app.models.user import User
from app.models.candidate import Candidate
from app.utils.security import (
    hash_password, validate_password_strength, generate_random_password
)
from app.utils.file_utils import save_upload_file, safe_delete_file
from app.utils.excel_utils import parse_candidates_from_excel
from app.services.email_service import send_candidate_welcome_email

router = APIRouter(prefix="/Candidates", tags=["Candidate Management"])


def _candidate_to_dict(c: Candidate) -> dict:
    return {
        "id": c.id,
        "email_id": c.email_id,
        "name_of_cand": c.name_of_cand,
        "roll_no": c.roll_no,
        "created_by": c.created_by,
        "photo": c.photo,
        "created_at": c.created_at,
    }


@router.get("/Candidate-list/{createdby}")
async def get_candidates(createdby: str, db: AsyncSession = Depends(get_db)):
    """Fetches all candidates created by a specific supervisor."""
    result = await db.execute(
        select(Candidate)
        .where(Candidate.created_by == createdby.lower())
        .order_by(Candidate.created_at.desc())
    )
    candidates = result.scalars().all()
    return [_candidate_to_dict(c) for c in candidates]


@router.delete("/Delete-Candidate/{emailID}")
async def delete_candidate(emailID: str, db: AsyncSession = Depends(get_db)):
    """Deletes a candidate account and all associated data."""
    email = emailID.lower()

    # Find candidate record
    cand_result = await db.execute(select(Candidate).where(Candidate.email_id == email))
    candidate = cand_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    # Delete photo if not default
    safe_delete_file(candidate.photo)

    # Delete candidatedata record
    await db.delete(candidate)

    # Delete User login record
    await db.execute(delete(User).where(User.email_id == email))

    await db.commit()

    return {"message": "Candidate, associated user, and photo deleted successfully"}


@router.put("/Update-Candidate/{emailID}")
async def update_candidate(
    emailID: str,
    nameofCand: Optional[str] = Form(None),
    rollNo: Optional[int] = Form(None),
    photo: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
):
    """Updates a candidate's name, roll number, and/or photo."""
    email = emailID.lower()

    cand_result = await db.execute(select(Candidate).where(Candidate.email_id == email))
    candidate = cand_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    # Handle photo update
    if photo and photo.filename:
        try:
            new_photo = await save_upload_file(photo, subfolder="photos")
            safe_delete_file(candidate.photo)
            candidate.photo = new_photo
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    if nameofCand is not None:
        candidate.name_of_cand = nameofCand
    if rollNo is not None:
        candidate.roll_no = rollNo

    await db.commit()
    await db.refresh(candidate)

    return {
        "message": "Candidate updated successfully",
        "updatedCandidate": _candidate_to_dict(candidate),
    }


@router.post("/Upload-Candidate/{createdby}", status_code=status.HTTP_201_CREATED)
async def upload_candidates_excel(
    createdby: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """Bulk-imports candidates from an Excel file."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded")

    # Save temp file
    content = await file.read()
    with tempfile.NamedTemporaryFile(delete=False, suffix=".xlsx") as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        candidates_data = parse_candidates_from_excel(tmp_path)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse Excel file: {str(e)}")
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    created = []
    skipped = []

    for cand_data in candidates_data:
        email = cand_data["email"].lower()

        # Check email uniqueness
        existing = await db.execute(select(User).where(User.email_id == email))
        if existing.scalar_one_or_none():
            skipped.append(email)
            continue

        # Generate random password
        plain_password = generate_random_password()
        hashed_pw = hash_password(plain_password)

        # Create User record
        new_user = User(
            email_id=email,
            password=hashed_pw,
            user_type="Candidate",
        )
        db.add(new_user)
        await db.flush()

        # Create Candidate record
        new_cand = Candidate(
            email_id=email,
            name_of_cand=cand_data["name"],
            roll_no=cand_data["roll_no"],
            created_by=createdby.lower(),
            photo=cand_data.get("photo") or "uploads/default_candidate.png",
        )
        db.add(new_cand)
        await db.flush()

        # Send welcome email
        await send_candidate_welcome_email(cand_data["name"], email, plain_password)

        created.append({
            "email": email,
            "name": cand_data["name"],
            "roll_no": cand_data["roll_no"],
        })

    await db.commit()

    return {
        "message": "Candidates uploaded successfully",
        "created_count": len(created),
        "skipped_count": len(skipped),
        "created": created,
        "skipped": skipped,
    }
