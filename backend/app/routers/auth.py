"""
Authentication Router — /user
Handles login, signup, forgot password, and password reset.
"""
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional

from app.database import get_db
from app.models.user import User
from app.models.supervisor import Supervisor
from app.models.candidate import Candidate
from app.schemas.auth import (
    LoginRequest, LoginResponse, ForgotPasswordRequest,
    ResetPasswordRequest, MessageResponse,
)
from app.utils.security import (
    hash_password, verify_password, validate_password_strength,
    create_jwt_token, generate_otp,
)
from app.utils.file_utils import save_upload_file, safe_delete_file
from app.services.email_service import (
    send_candidate_welcome_email, send_supervisor_welcome_email, send_otp_reset_email
)

router = APIRouter(prefix="/user", tags=["Authentication"])


@router.post("/login", response_model=LoginResponse)
async def login(request: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Authenticates any user type and returns a JWT token."""
    if not request.EmailId or not request.Password:
        raise HTTPException(status_code=500, detail="All fields must be filled")

    # Find user by email
    result = await db.execute(select(User).where(User.email_id == str(request.EmailId).lower()))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=500, detail="Incorrect Email")

    if not verify_password(request.Password, user.password):
        raise HTTPException(status_code=500, detail="Incorrect Password")

    # Create JWT token
    token = create_jwt_token({"sub": user.email_id, "role": user.user_type})

    response_data = {
        "user": user.email_id,
        "token": token,
        "userType": user.user_type,
    }

    # If supervisor, include profile info
    if user.user_type == "Supervisor":
        sv_result = await db.execute(
            select(Supervisor).where(Supervisor.email_id == user.email_id)
        )
        sv = sv_result.scalar_one_or_none()
        if sv:
            response_data["nameofsv"] = sv.name_of_sv
            response_data["orgName"] = sv.org_name
            response_data["photo"] = sv.photo

    return response_data


@router.post("/signup", status_code=status.HTTP_201_CREATED)
async def signup(
    EmailId: str = Form(...),
    Password: str = Form(...),
    createdby: str = Form(...),
    nameofCand: Optional[str] = Form(None),
    rollNo: Optional[int] = Form(None),
    nameofuser: Optional[str] = Form(None),
    org: Optional[str] = Form(None),
    ContactNumber: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
):
    """
    Creates a new account. Creator role determines the new account type:
    - Admin creates Supervisor
    - Supervisor creates Candidate
    """
    email_lower = EmailId.lower().strip()

    # Check email uniqueness
    existing = await db.execute(select(User).where(User.email_id == email_lower))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=500, detail="This Email Is Already Used")

    # Validate password strength
    if not validate_password_strength(Password):
        raise HTTPException(
            status_code=500,
            detail="Password must be at least 6 characters, include a letter, a number, and a symbol.",
        )

    # Determine creator's role
    creator_result = await db.execute(select(User).where(User.email_id == createdby.lower()))
    creator = creator_result.scalar_one_or_none()
    if not creator:
        raise HTTPException(status_code=404, detail="Creator account not found")

    hashed_pw = hash_password(Password)
    photo_path = None

    if photo and photo.filename:
        try:
            photo_path = await save_upload_file(photo, subfolder="photos")
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    if creator.user_type == "Supervisor":
        # Create Candidate account
        if not nameofCand or rollNo is None:
            raise HTTPException(status_code=400, detail="Candidate name and roll number are required")

        new_user = User(
            email_id=email_lower,
            password=hashed_pw,
            user_type="Candidate",
        )
        db.add(new_user)
        await db.flush()

        new_candidate = Candidate(
            email_id=email_lower,
            name_of_cand=nameofCand,
            roll_no=rollNo,
            created_by=createdby.lower(),
            photo=photo_path or "uploads/default_candidate.png",
        )
        db.add(new_candidate)
        await db.commit()
        await db.refresh(new_candidate)

        # Send welcome email (non-blocking)
        await send_candidate_welcome_email(nameofCand, email_lower, Password)

        return {"message": "Candidate account added successfully.", "candidate": {
            "id": new_candidate.id,
            "email_id": new_candidate.email_id,
            "name_of_cand": new_candidate.name_of_cand,
            "roll_no": new_candidate.roll_no,
            "photo": new_candidate.photo,
            "created_by": new_candidate.created_by,
        }}

    elif creator.user_type == "Admin":
        # Create Supervisor account
        if not nameofuser or not org or not ContactNumber:
            raise HTTPException(status_code=400, detail="Supervisor name, organization, and contact are required")

        new_user = User(
            email_id=email_lower,
            password=hashed_pw,
            user_type="Supervisor",
        )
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

        # Send welcome email
        await send_supervisor_welcome_email(nameofuser, email_lower, Password, org)

        return {"message": "Supervisor Created Successfully", "newSv": {
            "id": new_sv.id,
            "email_id": new_sv.email_id,
            "name_of_sv": new_sv.name_of_sv,
            "org_name": new_sv.org_name,
            "contact_number": new_sv.contact_number,
            "photo": new_sv.photo,
            "created_by": new_sv.created_by,
        }}
    else:
        raise HTTPException(status_code=403, detail="Candidates cannot create accounts")


@router.post("/forgotPassword", response_model=MessageResponse)
async def forgot_password(request: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Generates and emails a 6-digit OTP for password reset."""
    email = str(request.emailID).lower()

    user_result = await db.execute(select(User).where(User.email_id == email))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Get user's name based on role
    name = "User"
    if user.user_type == "Supervisor":
        sv_result = await db.execute(select(Supervisor).where(Supervisor.email_id == email))
        sv = sv_result.scalar_one_or_none()
        if sv:
            name = sv.name_of_sv
    elif user.user_type == "Candidate":
        cand_result = await db.execute(select(Candidate).where(Candidate.email_id == email))
        cand = cand_result.scalar_one_or_none()
        if cand:
            name = cand.name_of_cand

    # Generate OTP and set expiry (10 minutes)
    otp = generate_otp()
    user.reset_otp = otp
    user.otp_expiry = datetime.now(timezone.utc) + timedelta(minutes=10)
    await db.commit()

    # Send OTP email
    await send_otp_reset_email(name, email, otp)

    return {"message": "OTP sent to email!"}


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(request: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Resets a user's password after OTP verification."""
    email = str(request.emailId).lower()

    user_result = await db.execute(select(User).where(User.email_id == email))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="User not found")

    # Validate OTP
    now = datetime.now(timezone.utc)
    otp_expiry = user.otp_expiry
    if otp_expiry and otp_expiry.tzinfo is None:
        otp_expiry = otp_expiry.replace(tzinfo=timezone.utc)

    if not user.reset_otp or user.reset_otp != request.otp or not otp_expiry or now > otp_expiry:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")

    # Validate new password strength
    if not validate_password_strength(request.newPassword):
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 6 characters, include a letter, a number, and a symbol.",
        )

    # Update password and clear OTP
    user.password = hash_password(request.newPassword)
    user.reset_otp = None
    user.otp_expiry = None
    await db.commit()

    return {"message": "Password reset successful!"}
