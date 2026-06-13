"""
Centralized Structured Logging Configuration
Implements comprehensive logging for:
- Authentication events
- API requests and responses
- Examination activities
- Validation failures
- Security events
- System errors and audit trails
"""
import logging
import sys
import time
import json
from datetime import datetime, timezone
from typing import Callable
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

# ─────────────────────────────────────────
# Configure Root Logger
# ─────────────────────────────────────────

class StructuredFormatter(logging.Formatter):
    """JSON-structured log formatter for easy monitoring and parsing."""

    def format(self, record: logging.LogRecord) -> str:
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno,
        }
        if record.exc_info:
            log_entry["exception"] = self.formatException(record.exc_info)
        if hasattr(record, "extra"):
            log_entry.update(record.extra)
        return json.dumps(log_entry, ensure_ascii=False)


def setup_logging(level: str = "INFO") -> None:
    """Configure application-wide structured logging."""
    root_logger = logging.getLogger()
    root_logger.setLevel(getattr(logging, level.upper(), logging.INFO))

    # Remove existing handlers
    root_logger.handlers.clear()

    # Console handler with structured format
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setFormatter(StructuredFormatter())
    root_logger.addHandler(console_handler)

    # Suppress noisy third-party loggers
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)


# ─────────────────────────────────────────
# Request/Response Logging Middleware
# ─────────────────────────────────────────

logger = logging.getLogger("exam_portal.api")


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """
    Middleware that logs every API request and response with:
    - Method, path, query params
    - Response status code and duration
    - Client IP address
    - Request ID for correlation
    """

    SENSITIVE_PATHS = {"/user/login", "/user/signup", "/user/reset-password"}

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        start_time = time.perf_counter()
        request_id = f"{int(time.time() * 1000)}"

        # Log incoming request
        is_sensitive = any(request.url.path.startswith(p) for p in self.SENSITIVE_PATHS)
        log_data = {
            "event": "api_request",
            "request_id": request_id,
            "method": request.method,
            "path": request.url.path,
            "client_ip": self._get_client_ip(request),
        }
        if not is_sensitive:
            log_data["query_params"] = str(request.query_params)

        logger.info("Incoming request", extra={"extra": log_data})

        # Process request
        try:
            response = await call_next(request)
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

            response_log = {
                "event": "api_response",
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": duration_ms,
            }

            if response.status_code >= 400:
                logger.warning("Request completed with error", extra={"extra": response_log})
            else:
                logger.info("Request completed", extra={"extra": response_log})

            # Add request ID to response headers for correlation
            response.headers["X-Request-ID"] = request_id
            response.headers["X-Response-Time"] = f"{duration_ms}ms"
            return response

        except Exception as exc:
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            logger.error(
                "Unhandled exception",
                exc_info=True,
                extra={"extra": {
                    "event": "api_error",
                    "request_id": request_id,
                    "path": request.url.path,
                    "duration_ms": duration_ms,
                }},
            )
            raise

    def _get_client_ip(self, request: Request) -> str:
        forwarded_for = request.headers.get("X-Forwarded-For")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        return request.client.host if request.client else "unknown"


# ─────────────────────────────────────────
# Domain-Specific Loggers
# ─────────────────────────────────────────

def log_auth_event(event: str, email: str, success: bool, detail: str = ""):
    """Log authentication events (login, logout, OTP, password reset)."""
    auth_logger = logging.getLogger("exam_portal.auth")
    level = logging.INFO if success else logging.WARNING
    auth_logger.log(level, event, extra={"extra": {
        "event_type": "auth",
        "auth_event": event,
        "email": email,
        "success": success,
        "detail": detail,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }})


def log_exam_event(event: str, exam_id: str = "", schedule_id: str = "", candidate_email: str = "", detail: str = ""):
    """Log examination activities (exam start, submit, question answered)."""
    exam_logger = logging.getLogger("exam_portal.exam")
    exam_logger.info(event, extra={"extra": {
        "event_type": "exam",
        "exam_event": event,
        "exam_id": exam_id,
        "schedule_id": schedule_id,
        "candidate_email": candidate_email,
        "detail": detail,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }})


def log_security_event(event: str, detail: str = "", ip: str = "", user: str = ""):
    """Log security-sensitive events (access denied, suspicious activity)."""
    security_logger = logging.getLogger("exam_portal.security")
    security_logger.warning(event, extra={"extra": {
        "event_type": "security",
        "security_event": event,
        "ip_address": ip,
        "user": user,
        "detail": detail,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }})
