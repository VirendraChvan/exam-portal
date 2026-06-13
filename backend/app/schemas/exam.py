from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class QuestionCreate(BaseModel):
    question: str
    que_trans: str
    option1: str
    option2: str
    option3: str
    option4: str
    option1t: str
    option2t: str
    option3t: str
    option4t: str
    ans: str
    photo: Optional[str] = None


class QuestionUpdate(BaseModel):
    question: Optional[str] = None
    que_trans: Optional[str] = None
    option1: Optional[str] = None
    option2: Optional[str] = None
    option3: Optional[str] = None
    option4: Optional[str] = None
    option1t: Optional[str] = None
    option2t: Optional[str] = None
    option3t: Optional[str] = None
    option4t: Optional[str] = None
    ans: Optional[str] = None
    photo: Optional[str] = None


class QuestionResponse(BaseModel):
    id: str
    exam_id: str
    question: str
    que_trans: str
    option1: str
    option2: str
    option3: str
    option4: str
    option1t: str
    option2t: str
    option3t: str
    option4t: str
    ans: str
    photo: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class QuestionPublicResponse(BaseModel):
    """Question response without the correct answer — for candidates"""
    id: str
    exam_id: str
    question: str
    que_trans: str
    option1: str
    option2: str
    option3: str
    option4: str
    option1t: str
    option2t: str
    option3t: str
    option4t: str
    photo: Optional[str] = None
    given_ans: Optional[str] = None  # Candidate's selected answer

    class Config:
        from_attributes = True


class ExamCreate(BaseModel):
    examTitle: str
    examDesc: str
    createdby: str


class ExamUpdate(BaseModel):
    examTitle: Optional[str] = None
    examDesc: Optional[str] = None
    examDuration: Optional[int] = None
    MarkPerQue: Optional[float] = None
    examlang: Optional[str] = None


class ExamResponse(BaseModel):
    id: str
    exam_title: str
    exam_desc: str
    exam_lang: str
    exam_duration: int
    mark_per_que: float
    created_by: str
    created_at: datetime
    questions: List[QuestionResponse] = []

    class Config:
        from_attributes = True


class ExamListResponse(BaseModel):
    id: str
    exam_title: str
    exam_desc: str
    exam_lang: str
    exam_duration: int
    mark_per_que: float
    created_by: str
    created_at: datetime
    question_count: int = 0

    class Config:
        from_attributes = True
