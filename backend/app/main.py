"""
viro.exam — FastAPI Application Entry Point

Features:
- Async SQLAlchemy with PostgreSQL
- JWT-based authentication
- File upload support (multipart)
- WebSocket support for live exam monitoring
- Structured request/response logging
- Standardized API response format
- CORS configured for frontend
- Static file serving for uploads
"""
import os
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import create_tables
from app.middleware.logging import setup_logging, RequestLoggingMiddleware
from app.routers import auth, exams, candidates, launchpad, results, profile, candidate_exam, admin, utility, monitoring, redis_admin
from app.routers import ai_questions

# Configure logging before anything else
setup_logging(level="DEBUG" if settings.DEBUG else "INFO")
logger = logging.getLogger("exam_portal.main")


# ─────────────────────────────────────────
# Lifespan (startup / shutdown)
# ─────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown lifecycle."""
    logger.info("Starting viro.exam API server...")

    # Ensure upload directories exist
    for subdir in ["photos", "questions"]:
        Path(os.path.join(settings.UPLOAD_DIR, subdir)).mkdir(parents=True, exist_ok=True)

    # Create DB tables (dev mode — use Alembic for production migrations)
    try:
        await create_tables()
        logger.info("Database tables verified/created successfully")
    except Exception as e:
        logger.error(f"Database initialization failed: {e}")
        raise

    logger.info(f"viro.exam API server started — {settings.APP_NAME} v{settings.APP_VERSION}")
    yield

    logger.info("viro.exam API server shutting down...")


# ─────────────────────────────────────────
# FastAPI App
# ─────────────────────────────────────────

app = FastAPI(
    title="viro.exam API",
    description="Professional online examination management system",
    version=settings.APP_VERSION,
    docs_url="/api/docs" if settings.DEBUG else None,
    redoc_url="/api/redoc" if settings.DEBUG else None,
    lifespan=lifespan,
)

# ─────────────────────────────────────────
# Middleware (order matters — first added = outermost)
# ─────────────────────────────────────────

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request/Response logging
app.add_middleware(RequestLoggingMiddleware)

# ─────────────────────────────────────────
# Static Files (uploaded media)
# ─────────────────────────────────────────

# Ensure the uploads directory exists
Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)

app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Static assets (sample downloads, etc.)
_static_dir = Path(__file__).parent / "static"
_static_dir.mkdir(parents=True, exist_ok=True)
app.mount("/static", StaticFiles(directory=str(_static_dir)), name="static")


# ─────────────────────────────────────────
# Standardized API Response Exception Handlers
# ─────────────────────────────────────────

@app.exception_handler(404)
async def not_found_handler(request: Request, exc):
    return JSONResponse(
        status_code=404,
        content={
            "success": False,
            "status_code": 404,
            "message": "Resource not found",
            "error": str(exc.detail) if hasattr(exc, "detail") else "Not Found",
            "path": str(request.url.path),
        },
    )


@app.exception_handler(400)
async def bad_request_handler(request: Request, exc):
    return JSONResponse(
        status_code=400,
        content={
            "success": False,
            "status_code": 400,
            "message": "Bad request",
            "error": str(exc.detail) if hasattr(exc, "detail") else "Bad Request",
            "path": str(request.url.path),
        },
    )


@app.exception_handler(401)
async def unauthorized_handler(request: Request, exc):
    return JSONResponse(
        status_code=401,
        content={
            "success": False,
            "status_code": 401,
            "message": "Authentication required",
            "error": "Invalid or expired token",
            "path": str(request.url.path),
        },
    )


@app.exception_handler(403)
async def forbidden_handler(request: Request, exc):
    return JSONResponse(
        status_code=403,
        content={
            "success": False,
            "status_code": 403,
            "message": "Access denied",
            "error": str(exc.detail) if hasattr(exc, "detail") else "Forbidden",
            "path": str(request.url.path),
        },
    )


@app.exception_handler(500)
async def server_error_handler(request: Request, exc):
    logger.error(f"Internal server error on {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "status_code": 500,
            "message": "Internal server error",
            "error": "An unexpected error occurred. Please try again later.",
            "path": str(request.url.path),
        },
    )


# ─────────────────────────────────────────
# Routers
# ─────────────────────────────────────────

app.include_router(auth.router)
app.include_router(exams.router)
app.include_router(candidates.router)
app.include_router(launchpad.router)
app.include_router(results.router)
app.include_router(profile.router)
app.include_router(candidate_exam.router)
app.include_router(admin.router)
app.include_router(utility.router)
app.include_router(monitoring.router)  # WebSocket live monitoring
app.include_router(redis_admin.router)  # Redis cache management
app.include_router(ai_questions.router)  # AI Question Generator


# ─────────────────────────────────────────
# Health Check
# ─────────────────────────────────────────

@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "success": True,
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }


@app.get("/", tags=["Root"])
async def root():
    return {
        "success": True,
        "message": f"Welcome to {settings.APP_NAME} API",
        "version": settings.APP_VERSION,
        "docs": "/api/docs",
    }
