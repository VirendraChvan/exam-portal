"""
Redis utility helpers for exam question caching.
All functions gracefully handle Redis unavailability — they silently
fall back and return None/False so callers can fall through to the DB.
"""
import json
import logging
from typing import Optional, List

logger = logging.getLogger(__name__)

try:
    import redis.asyncio as aioredis
    REDIS_AVAILABLE = True
except ImportError:
    REDIS_AVAILABLE = False
    logger.warning("redis package not installed — caching disabled")

_redis_client = None
REDIS_URL = "redis://localhost:6379"
EXAM_KEY_PREFIX = "exam:questions:"
CACHE_TTL = 86400  # 24 hours


async def get_redis_client():
    """Return a connected Redis client, or None if Redis is unavailable."""
    global _redis_client
    if not REDIS_AVAILABLE:
        return None
    try:
        if _redis_client is None:
            _redis_client = aioredis.from_url(
                REDIS_URL,
                encoding="utf-8",
                decode_responses=True,
                socket_connect_timeout=2,
                socket_timeout=2,
            )
        # Quick ping to verify connectivity
        await _redis_client.ping()
        return _redis_client
    except Exception as e:
        logger.debug(f"Redis unavailable: {e}")
        _redis_client = None
        return None


async def cache_exam_questions(exam_id: str, questions: list) -> bool:
    """Serialize and cache exam questions. Returns True on success."""
    r = await get_redis_client()
    if r is None:
        return False
    try:
        key = f"{EXAM_KEY_PREFIX}{exam_id}"
        await r.set(key, json.dumps(questions), ex=CACHE_TTL)
        logger.info(f"[Redis] Cached {len(questions)} questions for exam {exam_id}")
        return True
    except Exception as e:
        logger.debug(f"[Redis] cache_exam_questions failed: {e}")
        return False


async def get_cached_questions(exam_id: str) -> Optional[List[dict]]:
    """Retrieve cached questions. Returns None on miss or Redis down."""
    r = await get_redis_client()
    if r is None:
        return None
    try:
        key = f"{EXAM_KEY_PREFIX}{exam_id}"
        data = await r.get(key)
        if data:
            logger.info(f"[Redis] Cache HIT for exam {exam_id}")
            return json.loads(data)
        logger.info(f"[Redis] Cache MISS for exam {exam_id}")
        return None
    except Exception as e:
        logger.debug(f"[Redis] get_cached_questions failed: {e}")
        return None


async def invalidate_exam_cache(exam_id: str) -> bool:
    """Remove cached questions for an exam. Returns True on success."""
    r = await get_redis_client()
    if r is None:
        return False
    try:
        key = f"{EXAM_KEY_PREFIX}{exam_id}"
        await r.delete(key)
        logger.info(f"[Redis] Invalidated cache for exam {exam_id}")
        return True
    except Exception as e:
        logger.debug(f"[Redis] invalidate_exam_cache failed: {e}")
        return False


async def get_all_cached_exam_ids() -> List[str]:
    """Scan for all cached exam IDs. Returns empty list on failure."""
    r = await get_redis_client()
    if r is None:
        return []
    try:
        keys = []
        async for key in r.scan_iter(f"{EXAM_KEY_PREFIX}*"):
            keys.append(key.replace(EXAM_KEY_PREFIX, ""))
        return keys
    except Exception as e:
        logger.debug(f"[Redis] get_all_cached_exam_ids failed: {e}")
        return []


async def redis_status() -> dict:
    """Return Redis connectivity status."""
    r = await get_redis_client()
    if r is None:
        return {"status": "unavailable", "message": "Redis is not reachable or not installed"}
    try:
        info = await r.info("server")
        return {
            "status": "connected",
            "version": info.get("redis_version", "unknown"),
            "uptime_seconds": info.get("uptime_in_seconds", 0),
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}
