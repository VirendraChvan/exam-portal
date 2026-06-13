"""
Exam Launchpad Router — /ExamLaunchpad
Manages candidate groups and exam schedules for supervisors.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from sqlalchemy.orm import selectinload
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from app.database import get_db
from app.models.supervisor import Supervisor, ExamSchedule, StudentGroup
from app.models.candidate import Candidate, group_candidates, group_schedules

router = APIRouter(prefix="/ExamLaunchpad", tags=["Exam Launchpad"])


# ─────────────────────────────────────────
# Candidate Groups
# ─────────────────────────────────────────

@router.get("/candidate-groups/{SvUser}")
async def get_candidate_groups(SvUser: str, db: AsyncSession = Depends(get_db)):
    """Retrieves all candidate groups belonging to a supervisor."""
    sv_result = await db.execute(
        select(Supervisor)
        .where(Supervisor.email_id == SvUser.lower())
        .options(
            selectinload(Supervisor.student_groups).selectinload(StudentGroup.candidates),
            selectinload(Supervisor.student_groups).selectinload(StudentGroup.schedules),
        )
    )
    sv = sv_result.scalar_one_or_none()
    if not sv:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    groups = []
    for g in sv.student_groups:
        groups.append({
            "id": g.id,
            "supervisor_id": g.supervisor_id,
            "group_name": g.group_name,
            "created_at": g.created_at,
            "candidate_count": len(g.candidates),
            "candidates": [
                {
                    "id": c.id,
                    "email_id": c.email_id,
                    "name_of_cand": c.name_of_cand,
                    "roll_no": c.roll_no,
                    "photo": c.photo,
                }
                for c in g.candidates
            ],
            "schedule_ids": [s.id for s in g.schedules],
        })
    return groups


class GroupCreateRequest(BaseModel):
    groupName: str
    selectedCandidates: Optional[List[str]] = []
    examschedules: Optional[List[str]] = []


@router.post("/candidate-groups/Create-group/{SvUser}", status_code=status.HTTP_201_CREATED)
async def create_group(SvUser: str, body: GroupCreateRequest, db: AsyncSession = Depends(get_db)):
    """Creates a new candidate group and links it to candidates."""
    sv_result = await db.execute(
        select(Supervisor).where(Supervisor.email_id == SvUser.lower())
    )
    sv = sv_result.scalar_one_or_none()
    if not sv:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    # Uniqueness check: group name must be unique per supervisor
    dup = await db.execute(
        select(StudentGroup).where(
            StudentGroup.group_name == body.groupName,
            StudentGroup.supervisor_id == sv.id,
        )
    )
    if dup.scalar_one_or_none():
        raise HTTPException(
            status_code=400,
            detail=f"A group named '{body.groupName}' already exists. Please use a unique name."
        )

    candidates = []
    if body.selectedCandidates:
        cand_ids = body.selectedCandidates
        cands_result = await db.execute(
            select(Candidate).where(Candidate.id.in_(cand_ids))
        )
        candidates = list(cands_result.scalars().all())

    schedules = []
    if body.examschedules:
        scheds_result = await db.execute(
            select(ExamSchedule).where(ExamSchedule.id.in_(body.examschedules))
        )
        schedules = list(scheds_result.scalars().all())

    new_group = StudentGroup(
        supervisor_id=sv.id,
        group_name=body.groupName,
        candidates=candidates,
        schedules=schedules
    )
    db.add(new_group)
    await db.commit()
    await db.refresh(new_group)

    return {
        "message": "Group created successfully",
        "newGroup": {
            "id": new_group.id,
            "group_name": new_group.group_name,
            "supervisor_id": new_group.supervisor_id,
            "created_at": new_group.created_at,
        },
    }


class GroupUpdateRequest(BaseModel):
    groupName: Optional[str] = None
    selectedCandidates: Optional[List[str]] = []
    examschedules: Optional[List[str]] = []


@router.put("/candidate-groups/update-group/{SvUser}/{candGroupID}")
async def update_group(
    SvUser: str,
    candGroupID: str,
    body: GroupUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Updates an existing candidate group — name, candidates, and schedules."""
    result = await db.execute(
        select(StudentGroup)
        .where(StudentGroup.id == candGroupID)
        .options(selectinload(StudentGroup.candidates), selectinload(StudentGroup.schedules))
    )
    group = result.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    if body.groupName is not None:
        group.group_name = body.groupName

    # Update candidates
    if body.selectedCandidates is not None:
        cands_result = await db.execute(
            select(Candidate).where(Candidate.id.in_(body.selectedCandidates))
        )
        group.candidates = list(cands_result.scalars().all())

    # Update schedules
    if body.examschedules is not None:
        scheds_result = await db.execute(
            select(ExamSchedule).where(ExamSchedule.id.in_(body.examschedules))
        )
        group.schedules = list(scheds_result.scalars().all())

    await db.commit()
    await db.refresh(group)

    return {
        "message": "Group updated successfully!",
        "updatedGroup": {
            "id": group.id,
            "group_name": group.group_name,
            "supervisor_id": group.supervisor_id,
        },
    }


@router.delete("/candidate-groups/delete-group/{SvUser}/{candGroupID}")
async def delete_group(SvUser: str, candGroupID: str, db: AsyncSession = Depends(get_db)):
    """Deletes a candidate group and removes it from all candidates."""
    result = await db.execute(select(StudentGroup).where(StudentGroup.id == candGroupID))
    group = result.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    await db.delete(group)
    await db.commit()
    return {"message": "Group deleted successfully"}


# ─────────────────────────────────────────
# Exam Schedules
# ─────────────────────────────────────────

@router.get("/exam-schedules/{SvUser}")
async def get_exam_schedules(SvUser: str, db: AsyncSession = Depends(get_db)):
    """Retrieves all exam schedules for a supervisor."""
    sv_result = await db.execute(
        select(Supervisor)
        .where(Supervisor.email_id == SvUser.lower())
        .options(
            selectinload(Supervisor.exam_schedules).selectinload(ExamSchedule.exam),
            selectinload(Supervisor.exam_schedules).selectinload(ExamSchedule.groups),
        )
    )
    sv = sv_result.scalar_one_or_none()
    if not sv:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    schedules = []
    for s in sv.exam_schedules:
        schedules.append({
            "id": s.id,
            "supervisor_id": s.supervisor_id,
            "schedule_name": s.schedule_name,
            "scheduled_time": s.scheduled_time,
            "exam_id": s.exam_id,
            "camera_status": s.camera_status,
            "created_at": s.created_at,
            "exam": {
                "id": s.exam.id,
                "exam_title": s.exam.exam_title,
                "exam_duration": s.exam.exam_duration,
            } if s.exam else None,
            "group_ids": [g.id for g in s.groups],
        })
    return schedules


class ScheduleCreateRequest(BaseModel):
    scheduleName: str
    scheduledTime: datetime
    Exam: Optional[str] = None
    candGroups: Optional[List[str]] = []


@router.post("/exam-schedules/Create-schedules/{SvUser}", status_code=status.HTTP_201_CREATED)
async def create_schedule(SvUser: str, body: ScheduleCreateRequest, db: AsyncSession = Depends(get_db)):
    """Creates a new exam schedule linked to an exam and candidate groups."""
    if not body.scheduleName or not body.scheduledTime:
        raise HTTPException(status_code=400, detail="scheduleName and scheduledTime are required")
    if not body.Exam:
        raise HTTPException(status_code=400, detail="Exam reference is required")

    sv_result = await db.execute(select(Supervisor).where(Supervisor.email_id == SvUser.lower()))
    sv = sv_result.scalar_one_or_none()
    if not sv:
        raise HTTPException(status_code=404, detail="Supervisor not found")

    # Uniqueness check: schedule name must be unique per supervisor
    dup = await db.execute(
        select(ExamSchedule).where(
            ExamSchedule.schedule_name == body.scheduleName,
            ExamSchedule.supervisor_id == sv.id,
        )
    )
    if dup.scalar_one_or_none():
        raise HTTPException(
            status_code=400,
            detail=f"A schedule named '{body.scheduleName}' already exists. Please use a unique name."
        )

    groups = []
    if body.candGroups:
        groups_result = await db.execute(
            select(StudentGroup).where(StudentGroup.id.in_(body.candGroups))
        )
        groups = list(groups_result.scalars().all())

    new_schedule = ExamSchedule(
        supervisor_id=sv.id,
        schedule_name=body.scheduleName,
        scheduled_time=body.scheduledTime,
        exam_id=body.Exam,
        groups=groups
    )
    db.add(new_schedule)
    await db.commit()
    await db.refresh(new_schedule)

    return {
        "message": "Schedule created successfully",
        "newSchedule": {
            "id": new_schedule.id,
            "schedule_name": new_schedule.schedule_name,
            "scheduled_time": new_schedule.scheduled_time,
            "exam_id": new_schedule.exam_id,
            "supervisor_id": new_schedule.supervisor_id,
        },
    }


class ScheduleUpdateRequest(BaseModel):
    scheduleName: Optional[str] = None
    scheduledTime: Optional[datetime] = None
    Exam: Optional[str] = None
    cameraStatus: Optional[str] = None
    candGroups: Optional[List[str]] = []


@router.put("/exam-schedules/update-schedule/{SvUser}/{esID}")
async def update_schedule(
    SvUser: str,
    esID: str,
    body: ScheduleUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Updates an existing exam schedule."""
    result = await db.execute(
        select(ExamSchedule)
        .where(ExamSchedule.id == esID)
        .options(selectinload(ExamSchedule.groups))
    )
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")

    if body.scheduleName is not None:
        schedule.schedule_name = body.scheduleName
    if body.scheduledTime is not None:
        schedule.scheduled_time = body.scheduledTime
    if body.Exam is not None:
        schedule.exam_id = body.Exam
    if body.cameraStatus is not None:
        schedule.camera_status = body.cameraStatus

    if body.candGroups is not None:
        groups_result = await db.execute(
            select(StudentGroup).where(StudentGroup.id.in_(body.candGroups))
        )
        schedule.groups = list(groups_result.scalars().all())

    await db.commit()
    await db.refresh(schedule)

    return {
        "message": "Schedule updated successfully",
        "updatedSchedule": {
            "id": schedule.id,
            "schedule_name": schedule.schedule_name,
            "scheduled_time": schedule.scheduled_time,
            "exam_id": schedule.exam_id,
            "camera_status": schedule.camera_status,
        },
    }


@router.delete("/exam-schedules/delete-schedule/{SvUser}/{esID}")
async def delete_schedule(SvUser: str, esID: str, db: AsyncSession = Depends(get_db)):
    """Deletes an exam schedule."""
    result = await db.execute(select(ExamSchedule).where(ExamSchedule.id == esID))
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")

    await db.delete(schedule)
    await db.commit()
    return {"message": "Schedule deleted successfully"}
