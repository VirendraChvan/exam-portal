from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class CandidateCreate(BaseModel):
    EmailId: EmailStr
    Password: str
    createdby: str
    nameofCand: str
    rollNo: int


class CandidateUpdate(BaseModel):
    nameofCand: Optional[str] = None
    rollNo: Optional[int] = None
    photo: Optional[str] = None


class CandidateResponse(BaseModel):
    id: str
    email_id: str
    name_of_cand: str
    roll_no: int
    created_by: str
    photo: str
    created_at: datetime

    class Config:
        from_attributes = True


class CandidateListResponse(BaseModel):
    id: str
    email_id: str
    name_of_cand: str
    roll_no: int
    created_by: str
    photo: str
    created_at: datetime
    group_count: int = 0

    class Config:
        from_attributes = True
