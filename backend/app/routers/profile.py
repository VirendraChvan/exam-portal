"""
Supervisor Profile Router — /ProfileSv
Fetch and update supervisor profile info.
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional

from app.database import get_db
from app.models.supervisor import Supervisor
from app.utils.file_utils import save_upload_file, safe_delete_file

router = APIRouter(prefix="/ProfileSv", tags=["Supervisor Profile"])


@router.get("/{SvUser}")
async def get_supervisor_profile(SvUser: str, db: AsyncSession = Depends(get_db)):
    """Fetches the complete supervisor profile."""
    result = await db.execute(select(Supervisor).where(Supervisor.email_id == SvUser.lower()))
    sv = result.scalar_one_or_none()
    if not sv:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    return {
        "id": sv.id,
        "email_id": sv.email_id,
        "name_of_sv": sv.name_of_sv,
        "org_name": sv.org_name,
        "contact_number": sv.contact_number,
        "photo": sv.photo,
        "created_by": sv.created_by,
        "created_at": sv.created_at,
    }


@router.put("/Update-supervisor/{emailID}")
async def update_supervisor_profile(
    emailID: str,
    nameofsv: Optional[str] = Form(None),
    orgName: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
):
    """Updates the supervisor's name, organization, and/or photo."""
    email = emailID.lower()
    result = await db.execute(select(Supervisor).where(Supervisor.email_id == email))
    sv = result.scalar_one_or_none()
    if not sv:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    if photo and photo.filename:
        try:
            new_photo = await save_upload_file(photo, subfolder="photos")
            safe_delete_file(sv.photo)
            sv.photo = new_photo
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    if nameofsv is not None:
        sv.name_of_sv = nameofsv
    if orgName is not None:
        sv.org_name = orgName

    await db.commit()
    await db.refresh(sv)

    return {
        "message": "Supervisor updated successfully",
        "updatedsv": {
            "id": sv.id,
            "email_id": sv.email_id,
            "name_of_sv": sv.name_of_sv,
            "org_name": sv.org_name,
            "contact_number": sv.contact_number,
            "photo": sv.photo,
        },
    }
