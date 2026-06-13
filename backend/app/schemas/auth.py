from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class LoginRequest(BaseModel):
    EmailId: EmailStr
    Password: str


class LoginResponse(BaseModel):
    user: str
    token: str
    userType: str
    nameofsv: Optional[str] = None
    orgName: Optional[str] = None
    photo: Optional[str] = None


class SignupRequest(BaseModel):
    EmailId: EmailStr
    Password: str
    createdby: str
    nameofCand: Optional[str] = None
    rollNo: Optional[int] = None
    nameofuser: Optional[str] = None
    org: Optional[str] = None
    ContactNumber: Optional[str] = None


class ForgotPasswordRequest(BaseModel):
    emailID: EmailStr


class ResetPasswordRequest(BaseModel):
    emailId: EmailStr
    otp: str
    newPassword: str


class MessageResponse(BaseModel):
    message: str


class UserResponse(BaseModel):
    id: str
    email_id: str
    user_type: str
    created_at: datetime

    class Config:
        from_attributes = True
