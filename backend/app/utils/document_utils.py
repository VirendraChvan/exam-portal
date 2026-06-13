"""
Document Text Extraction Utilities
Supports: .pdf, .docx, .txt, .md, .text
Gracefully handles missing optional libraries.
"""
import io
import logging
from typing import Optional

logger = logging.getLogger(__name__)

# Optional: pypdf (formerly PyPDF2)
try:
    from pypdf import PdfReader as _PdfReader
    PYPDF_AVAILABLE = True
except ImportError:
    try:
        from PyPDF2 import PdfReader as _PdfReader  # type: ignore
        PYPDF_AVAILABLE = True
    except ImportError:
        PYPDF_AVAILABLE = False
        logger.warning("pypdf / PyPDF2 not installed — PDF extraction disabled")

# Optional: python-docx
try:
    from docx import Document as _DocxDocument  # type: ignore
    DOCX_AVAILABLE = True
except ImportError:
    DOCX_AVAILABLE = False
    logger.warning("python-docx not installed — DOCX extraction disabled")


def extract_text_from_bytes(filename: str, content: bytes) -> Optional[str]:
    """
    Extract plain text from a file's raw bytes based on its extension.
    Returns extracted text string, or None if extraction fails.
    """
    name_lower = filename.lower()

    if name_lower.endswith(".pdf"):
        return _extract_pdf(content)
    elif name_lower.endswith(".docx"):
        return _extract_docx(content)
    elif name_lower.endswith((".txt", ".md", ".text", ".csv")):
        return _extract_text(content)
    else:
        # Attempt UTF-8 decode for unknown text-like files
        try:
            return content.decode("utf-8", errors="replace")
        except Exception:
            return None


def _extract_pdf(content: bytes) -> Optional[str]:
    """Extract text from PDF bytes using pypdf."""
    if not PYPDF_AVAILABLE:
        return "[PDF extraction unavailable — install pypdf: pip install pypdf]"
    try:
        reader = _PdfReader(io.BytesIO(content))
        pages_text = []
        for i, page in enumerate(reader.pages):
            try:
                text = page.extract_text()
                if text and text.strip():
                    pages_text.append(f"--- Page {i + 1} ---\n{text.strip()}")
            except Exception as pe:
                logger.debug(f"Could not extract text from PDF page {i + 1}: {pe}")
        if not pages_text:
            return "[PDF had no extractable text]"
        return "\n\n".join(pages_text)
    except Exception as e:
        logger.error(f"PDF extraction failed: {e}")
        return f"[PDF extraction error: {str(e)}]"


def _extract_docx(content: bytes) -> Optional[str]:
    """Extract text from DOCX bytes using python-docx."""
    if not DOCX_AVAILABLE:
        return "[DOCX extraction unavailable — install python-docx: pip install python-docx]"
    try:
        doc = _DocxDocument(io.BytesIO(content))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        # Also extract tables
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    paragraphs.append(row_text)
        if not paragraphs:
            return "[DOCX had no extractable text]"
        return "\n\n".join(paragraphs)
    except Exception as e:
        logger.error(f"DOCX extraction failed: {e}")
        return f"[DOCX extraction error: {str(e)}]"


def _extract_text(content: bytes) -> str:
    """Decode plain text files with UTF-8 fallback."""
    try:
        return content.decode("utf-8")
    except UnicodeDecodeError:
        return content.decode("latin-1", errors="replace")


def truncate_text(text: str, max_chars: int = 120_000) -> str:
    """
    Truncate extracted text to prevent LLM context overflow.
    120K chars ≈ ~30K tokens, well within Gemini Flash's 1M limit.
    """
    if len(text) <= max_chars:
        return text
    truncated = text[:max_chars]
    return truncated + f"\n\n[... Content truncated at {max_chars} characters to fit context window ...]"
