"""
Live Monitoring WebSocket Router — /ws
Real-time exam room monitoring with candidate camera streams.

Features:
- WebSocket connections for both supervisors and candidates
- Real-time join/leave status updates
- Camera stream signaling (WebRTC signaling server)
- Heartbeat/presence tracking
- Room-based isolation per schedule ID
"""
import json
import asyncio
import logging
from typing import Dict, Set
from datetime import datetime
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from dataclasses import dataclass, field, asdict

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ws", tags=["Live Monitoring"])


@dataclass
class ParticipantInfo:
    user_id: str
    name: str
    role: str          # "candidate" or "supervisor"
    roll_no: int = 0
    photo: str = ""
    joined_at: str = field(default_factory=lambda: datetime.utcnow().isoformat())
    is_active: bool = True


class ExamRoom:
    """
    Manages all WebSocket connections for a single exam schedule room.
    Provides supervisor-to-candidate and candidate-to-supervisor messaging.
    """

    def __init__(self, schedule_id: str):
        self.schedule_id = schedule_id
        # Maps user_id -> WebSocket
        self.supervisors: Dict[str, WebSocket] = {}
        self.candidates: Dict[str, WebSocket] = {}
        # Maps user_id -> ParticipantInfo
        self.participants: Dict[str, ParticipantInfo] = {}

    async def connect_supervisor(self, user_id: str, websocket: WebSocket, info: ParticipantInfo):
        await websocket.accept()
        self.supervisors[user_id] = websocket
        self.participants[user_id] = info
        logger.info(f"Supervisor {user_id} connected to room {self.schedule_id}")
        # Notify supervisor of all current candidates
        await self._send_room_snapshot(websocket)
        # Notify candidates that a supervisor joined
        await self._broadcast_to_candidates({
            "type": "supervisor_joined",
            "timestamp": datetime.utcnow().isoformat(),
        })

    async def connect_candidate(self, user_id: str, websocket: WebSocket, info: ParticipantInfo):
        await websocket.accept()
        self.candidates[user_id] = websocket
        self.participants[user_id] = info
        logger.info(f"Candidate {user_id} joined room {self.schedule_id}")
        # Notify all supervisors that this candidate joined
        await self._broadcast_to_supervisors({
            "type": "candidate_joined",
            "user_id": user_id,
            "participant": asdict(info),
            "timestamp": datetime.utcnow().isoformat(),
        })

    async def disconnect(self, user_id: str):
        is_supervisor = user_id in self.supervisors
        is_candidate = user_id in self.candidates

        if is_supervisor:
            del self.supervisors[user_id]
        if is_candidate:
            del self.candidates[user_id]
        if user_id in self.participants:
            del self.participants[user_id]

        if is_candidate:
            await self._broadcast_to_supervisors({
                "type": "candidate_left",
                "user_id": user_id,
                "timestamp": datetime.utcnow().isoformat(),
            })
        logger.info(f"{'Supervisor' if is_supervisor else 'Candidate'} {user_id} disconnected from {self.schedule_id}")

    async def relay_webrtc_signal(self, from_user: str, to_user: str, signal_data: dict):
        """Relay WebRTC signaling messages between participants."""
        if to_user == "supervisor":
            for ws in self.supervisors.values():
                try:
                    await ws.send_text(json.dumps({
                        "type": "webrtc_signal",
                        "from": from_user,
                        "signal": signal_data,
                        "timestamp": datetime.utcnow().isoformat(),
                    }))
                except Exception as e:
                    logger.error(f"Failed to relay signal from {from_user} to supervisor: {e}")
        else:
            target_ws = self.candidates.get(to_user) or self.supervisors.get(to_user)
            if target_ws:
                try:
                    await target_ws.send_text(json.dumps({
                        "type": "webrtc_signal",
                        "from": from_user,
                        "signal": signal_data,
                        "timestamp": datetime.utcnow().isoformat(),
                    }))
                except Exception as e:
                    logger.error(f"Failed to relay signal from {from_user} to {to_user}: {e}")

    async def _broadcast_to_supervisors(self, message: dict):
        """Send a message to all connected supervisors."""
        disconnected = []
        for sv_id, ws in self.supervisors.items():
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                disconnected.append(sv_id)
        for sv_id in disconnected:
            await self.disconnect(sv_id)

    async def _broadcast_to_candidates(self, message: dict):
        """Send a message to all connected candidates."""
        disconnected = []
        for cid, ws in self.candidates.items():
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                disconnected.append(cid)
        for cid in disconnected:
            await self.disconnect(cid)

    async def _broadcast_to_all(self, message: dict):
        """Broadcast a message to all participants."""
        all_conns = {**self.supervisors, **self.candidates}
        disconnected = []
        for uid, ws in all_conns.items():
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                disconnected.append(uid)
        for uid in disconnected:
            await self.disconnect(uid)

    async def _send_room_snapshot(self, websocket: WebSocket):
        """Send the current room state to a newly connected supervisor."""
        snapshot = {
            "type": "room_snapshot",
            "schedule_id": self.schedule_id,
            "candidates": [
                asdict(self.participants[uid])
                for uid in self.candidates
                if uid in self.participants
            ],
            "timestamp": datetime.utcnow().isoformat(),
        }
        await websocket.send_text(json.dumps(snapshot))

    @property
    def is_empty(self) -> bool:
        return not self.supervisors and not self.candidates


class RoomManager:
    """Manages all active exam rooms."""

    def __init__(self):
        self._rooms: Dict[str, ExamRoom] = {}

    def get_or_create_room(self, schedule_id: str) -> ExamRoom:
        if schedule_id not in self._rooms:
            self._rooms[schedule_id] = ExamRoom(schedule_id)
        return self._rooms[schedule_id]

    def cleanup_empty_rooms(self):
        empty = [sid for sid, room in self._rooms.items() if room.is_empty]
        for sid in empty:
            del self._rooms[sid]
            logger.info(f"Cleaned up empty room: {sid}")

    def get_active_rooms(self) -> list:
        return [
            {
                "schedule_id": sid,
                "supervisor_count": len(room.supervisors),
                "candidate_count": len(room.candidates),
            }
            for sid, room in self._rooms.items()
        ]


room_manager = RoomManager()


@router.websocket("/exam-room/{scheduleId}/supervisor")
async def supervisor_ws(
    websocket: WebSocket,
    scheduleId: str,
    user_id: str = Query(...),
    name: str = Query(...),
):
    """
    WebSocket endpoint for supervisors to join an exam room.
    Supervisors receive real-time candidate join/leave events and
    WebRTC signaling for camera stream setup.
    """
    room = room_manager.get_or_create_room(scheduleId)
    info = ParticipantInfo(
        user_id=user_id,
        name=name,
        role="supervisor",
    )
    await room.connect_supervisor(user_id, websocket, info)

    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
                msg_type = msg.get("type")

                if msg_type == "webrtc_signal":
                    # Relay WebRTC signal to target candidate
                    await room.relay_webrtc_signal(
                        from_user=user_id,
                        to_user=msg.get("to", ""),
                        signal_data=msg.get("signal", {}),
                    )
                elif msg_type == "ping":
                    await websocket.send_text(json.dumps({"type": "pong", "timestamp": datetime.utcnow().isoformat()}))
                elif msg_type == "request_snapshot":
                    await room._send_room_snapshot(websocket)

            except json.JSONDecodeError:
                logger.warning(f"Invalid JSON from supervisor {user_id}")

    except WebSocketDisconnect:
        await room.disconnect(user_id)
        room_manager.cleanup_empty_rooms()


@router.websocket("/exam-room/{scheduleId}/candidate")
async def candidate_ws(
    websocket: WebSocket,
    scheduleId: str,
    user_id: str = Query(...),
    name: str = Query(...),
    roll_no: int = Query(0),
    photo: str = Query(""),
):
    """
    WebSocket endpoint for candidates to join an exam room.
    Candidates connect to signal their presence and stream camera video
    to the supervisor via WebRTC.
    """
    room = room_manager.get_or_create_room(scheduleId)
    info = ParticipantInfo(
        user_id=user_id,
        name=name,
        role="candidate",
        roll_no=roll_no,
        photo=photo,
    )
    await room.connect_candidate(user_id, websocket, info)

    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
                msg_type = msg.get("type")

                if msg_type == "webrtc_signal":
                    # Relay WebRTC signal to target supervisor
                    await room.relay_webrtc_signal(
                        from_user=user_id,
                        to_user=msg.get("to", ""),
                        signal_data=msg.get("signal", {}),
                    )
                elif msg_type == "ping":
                    await websocket.send_text(json.dumps({"type": "pong", "timestamp": datetime.utcnow().isoformat()}))

            except json.JSONDecodeError:
                logger.warning(f"Invalid JSON from candidate {user_id}")

    except WebSocketDisconnect:
        await room.disconnect(user_id)
        room_manager.cleanup_empty_rooms()


@router.get("/active-rooms")
async def get_active_rooms():
    """Returns info about all currently active exam rooms (for admin monitoring)."""
    return {"active_rooms": room_manager.get_active_rooms()}
