import os
import uuid
import aiofiles
from pathlib import Path
from fastapi import UploadFile
from app.config import settings

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB


def get_upload_path(filename: str) -> str:
    """Get the full upload path for a file."""
    return os.path.join(settings.UPLOAD_DIR, filename)


def safe_delete_file(filepath: str) -> bool:
    """
    Safely deletes a file. Returns True if deleted, False if not found or default.
    Never deletes default photos.
    """
    if not filepath:
        return False
    default_files = [
        settings.DEFAULT_CANDIDATE_PHOTO,
        settings.DEFAULT_SUPERVISOR_PHOTO,
        "uploads/default_candidate.png",
        "uploads/default_supervisor.png",
        "uploads/default.jpg",
        "uploads/default.png",
    ]
    # Normalize paths for comparison
    norm_path = filepath.replace("\\", "/")
    if any(d in norm_path for d in default_files):
        return False
    try:
        if os.path.exists(filepath):
            os.remove(filepath)
            return True
    except OSError:
        pass
    return False


def _compress_image(image_bytes: bytes, max_dimension: int = 800, quality: int = 82) -> bytes:
    """
    Compress and resize an image using Pillow.

    - Resizes to fit within max_dimension × max_dimension while preserving aspect ratio.
    - Converts to RGB (handles RGBA, palette-mode, grayscale, etc.).
    - Saves as JPEG with the given quality and optimize=True.
    - Raises ValueError if the bytes are not a valid image.
    """
    try:
        from PIL import Image
        import io

        img = Image.open(io.BytesIO(image_bytes))
        img.verify()  # Detect truncated / corrupt files early
    except Exception as exc:
        raise ValueError(f"Invalid or corrupted image file: {exc}") from exc

    try:
        from PIL import Image
        import io

        # Re-open after verify() (verify() leaves the file pointer unusable)
        img = Image.open(io.BytesIO(image_bytes))

        # Convert to RGB so JPEG encoder accepts all source formats
        if img.mode not in ("RGB",):
            img = img.convert("RGB")

        # Resize preserving aspect ratio
        img.thumbnail((max_dimension, max_dimension), Image.LANCZOS)

        output = io.BytesIO()
        img.save(output, format="JPEG", quality=quality, optimize=True)
        return output.getvalue()
    except Exception as exc:
        raise ValueError(f"Failed to process image: {exc}") from exc


async def save_upload_file(upload_file: UploadFile, subfolder: str = "") -> str:
    """
    Saves an uploaded file to the uploads directory with a unique filename.
    Automatically compresses and resizes the image using Pillow.
    Returns the relative file path (e.g., 'uploads/photos/abc123.jpg').
    """
    if upload_file.content_type not in ALLOWED_IMAGE_TYPES:
        raise ValueError(f"Invalid file type: {upload_file.content_type}. Allowed: JPEG, PNG, GIF, WebP")

    # Ensure upload directory exists
    target_dir = os.path.join(settings.UPLOAD_DIR, subfolder) if subfolder else settings.UPLOAD_DIR
    Path(target_dir).mkdir(parents=True, exist_ok=True)

    # Read and validate file size
    content = await upload_file.read()
    if len(content) > MAX_FILE_SIZE:
        raise ValueError(f"File size exceeds maximum allowed size of {MAX_FILE_SIZE // (1024*1024)}MB")

    # Compress image — always outputs JPEG bytes
    compressed = _compress_image(content)

    # Generate unique filename (always .jpg after compression)
    unique_name = f"{uuid.uuid4().hex}.jpg"
    file_path = os.path.join(target_dir, unique_name)

    # Write compressed file
    async with aiofiles.open(file_path, "wb") as f:
        await f.write(compressed)

    # Return relative path with forward slashes
    return file_path.replace("\\", "/")


def save_bytes_as_image(image_bytes: bytes, subfolder: str = "questions") -> str:
    """
    Saves raw image bytes to disk (used for Excel-embedded image extraction).
    Compresses and resizes the image before saving.
    Returns the relative file path.
    """
    target_dir = os.path.join(settings.UPLOAD_DIR, subfolder)
    Path(target_dir).mkdir(parents=True, exist_ok=True)

    try:
        compressed = _compress_image(image_bytes)
    except ValueError:
        # If compression fails, fall back to saving the raw bytes as PNG
        compressed = image_bytes
        unique_name = f"{uuid.uuid4().hex}.png"
        file_path = os.path.join(target_dir, unique_name)
        with open(file_path, "wb") as f:
            f.write(compressed)
        return file_path.replace("\\", "/")

    unique_name = f"{uuid.uuid4().hex}.jpg"
    file_path = os.path.join(target_dir, unique_name)

    with open(file_path, "wb") as f:
        f.write(compressed)

    return file_path.replace("\\", "/")
