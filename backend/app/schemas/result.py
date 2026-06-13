from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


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
    _id: str  # exam id


class ResultQuestionResponse(BaseModel):
    id: str
    question_id: str
    question: str
    option1: str
    option2: str
    option3: str
    option4: str
    correct_ans: str
    given_ans: Optional[str] = None

    class Config:
        from_attributes = True


class ResultCandidateResponse(BaseModel):
    id: str
    email_id: str
    name_of_cand: str
    roll_no: int
    marks: float
    submitted_at: datetime
    submitted_questions: List[ResultQuestionResponse] = []

    class Config:
        from_attributes = True


class ResultResponse(BaseModel):
    id: str
    schedule_id: str
    schedule_name: str
    scheduled_time: datetime
    exam_title: str
    total_marks: float
    sv_email_id: str
    created_at: datetime
    cand_data: List[ResultCandidateResponse] = []

    class Config:
        from_attributes = True


class ResultListResponse(BaseModel):
    id: str
    schedule_id: str
    schedule_name: str
    scheduled_time: datetime
    exam_title: str
    total_marks: float
    sv_email_id: str
    created_at: datetime
    candidate_count: int = 0

    class Config:
        from_attributes = True
