from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


class SupervisorCreate(BaseModel):
    EmailId: EmailStr
    Password: str
    createdby: str
    nameofuser: str
    org: str
    ContactNumber: str


class SupervisorUpdate(BaseModel):
    nameofsv: Optional[str] = None
    orgName: Optional[str] = None
    photo: Optional[str] = None


class SupervisorResponse(BaseModel):
    id: str
    email_id: str
    name_of_sv: str
    org_name: str
    created_by: str
    contact_number: str
    photo: str
    created_at: datetime

    class Config:
        from_attributes = True


# Exam Schedule schemas
class ExamScheduleCreate(BaseModel):
    scheduleName: str
    scheduledTime: datetime
    Exam: Optional[str] = None
    candGroups: Optional[List[str]] = []


class ExamScheduleUpdate(BaseModel):
    scheduleName: Optional[str] = None
    scheduledTime: Optional[datetime] = None
    Exam: Optional[str] = None
    cameraStatus: Optional[str] = None
    candGroups: Optional[List[str]] = []


class ExamScheduleResponse(BaseModel):
    id: str
    supervisor_id: str
    schedule_name: str
    scheduled_time: datetime
    exam_id: Optional[str] = None
    camera_status: str
    created_at: datetime

    class Config:
        from_attributes = True


# Student Group schemas
class StudentGroupCreate(BaseModel):
    groupName: str
    selectedCandidates: Optional[List[str]] = []
    examschedules: Optional[List[str]] = []


class StudentGroupUpdate(BaseModel):
    groupName: Optional[str] = None
    selectedCandidates: Optional[List[str]] = []
    examschedules: Optional[List[str]] = []


class StudentGroupCandidateInfo(BaseModel):
    id: str
    email_id: str
    name_of_cand: str
    roll_no: int
    photo: str

    class Config:
        from_attributes = True


class StudentGroupResponse(BaseModel):
    id: str
    supervisor_id: str
    group_name: str
    created_at: datetime
    candidate_count: int = 0
    candidates: List[StudentGroupCandidateInfo] = []

    class Config:
        from_attributes = True
