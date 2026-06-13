"""
AI Question Generation Router — /AI-questions

Uses OpenRouter API (Gemini Flash free tier) to act as a Question Upload Agent.
The agent analyzes user instructions + uploaded documents and generates
bilingual exam questions matching the application's schema.
"""
import json
import logging
import re
from typing import List, Optional

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.config import settings
from app.database import get_db
from app.models.exam import Exam, Question
from app.utils.document_utils import extract_text_from_bytes, truncate_text

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/AI-questions", tags=["AI Question Generator"])

# ── Supported upload extensions ──
SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md", ".text", ".csv"}
MAX_FILE_SIZE_MB = 20
MAX_FILES = 5


# ─────────────────────────────────────────
# Helper: Build System Prompt
# ─────────────────────────────────────────

def _build_system_prompt(primary_lang: str, secondary_lang: str) -> str:
    return f"""You are a professional Exam Question Upload Agent for the viro.exam platform.
Your sole job is to generate high-quality multiple-choice exam questions based on the provided study material and instructions.

## Language Configuration
- Primary Language: {primary_lang}
- Secondary Language: {secondary_lang}

## Output Requirements
You MUST respond with ONLY a valid JSON array. No markdown, no explanations, no code blocks — just the raw JSON array.

Each question object in the array MUST have exactly these fields:
{{
  "question": "Question text in {primary_lang}",
  "que_trans": "Question text translated to {secondary_lang}",
  "option1": "Option A text in {primary_lang}",
  "option2": "Option B text in {primary_lang}",
  "option3": "Option C text in {primary_lang}",
  "option4": "Option D text in {primary_lang}",
  "option1t": "Option A translated to {secondary_lang}",
  "option2t": "Option B translated to {secondary_lang}",
  "option3t": "Option C translated to {secondary_lang}",
  "option4t": "Option D translated to {secondary_lang}",
  "ans": "option1"
}}

## Rules
1. The "ans" field MUST be exactly one of: "option1", "option2", "option3", "option4"
2. All 11 fields are REQUIRED — never omit any field
3. Questions must be factually accurate and based strictly on the provided material
4. Options must be plausible but only one should be clearly correct
5. Avoid trivially easy or trick questions
6. If no secondary language content is available, translate faithfully from the primary language
7. Return ONLY the JSON array — no preamble, no explanation, no markdown formatting

## Example Output (do NOT include this in your response)
[
  {{
    "question": "What is photosynthesis?",
    "que_trans": "प्रकाश संश्लेषण क्या है?",
    "option1": "Process of making food using sunlight",
    "option2": "Process of breaking down glucose",
    "option3": "Process of cellular respiration",
    "option4": "Process of nitrogen fixation",
    "option1t": "सूर्य के प्रकाश से भोजन बनाने की प्रक्रिया",
    "option2t": "ग्लूकोज को तोड़ने की प्रक्रिया",
    "option3t": "कोशिकीय श्वसन की प्रक्रिया",
    "option4t": "नाइट्रोजन स्थिरीकरण की प्रक्रिया",
    "ans": "option1"
  }}
]"""


def _build_user_prompt(instructions: str, documents_text: str) -> str:
    prompt_parts = [f"## User Instructions\n{instructions}"]
    if documents_text.strip():
        prompt_parts.append(f"## Study Material / Reference Documents\n\n{documents_text}")
    prompt_parts.append(
        "\nBased on the above instructions and study material, generate the exam questions as a JSON array following the specified schema exactly."
    )
    return "\n\n".join(prompt_parts)


# ─────────────────────────────────────────
# Helper: Parse AI Response
# ─────────────────────────────────────────

def _parse_questions_json(raw: str) -> List[dict]:
    """
    Extract and validate the JSON array from the LLM response.
    Handles cases where the model wraps in markdown code blocks.
    """
    text = raw.strip()

    # Strip markdown code blocks if present
    code_block = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if code_block:
        text = code_block.group(1).strip()

    # Find JSON array boundaries
    start = text.find("[")
    end = text.rfind("]")
    if start == -1 or end == -1:
        raise ValueError("No JSON array found in AI response")

    text = text[start: end + 1]

    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Invalid JSON from AI: {e}")

    if not isinstance(data, list):
        raise ValueError("Expected a JSON array from AI")

    # Validate each question
    required_fields = {
        "question", "que_trans",
        "option1", "option2", "option3", "option4",
        "option1t", "option2t", "option3t", "option4t",
        "ans"
    }
    valid_ans = {"option1", "option2", "option3", "option4"}

    validated = []
    for i, q in enumerate(data):
        if not isinstance(q, dict):
            logger.warning(f"Question {i} is not a dict, skipping")
            continue
        missing = required_fields - q.keys()
        if missing:
            logger.warning(f"Question {i} missing fields {missing}, skipping")
            continue
        if q.get("ans") not in valid_ans:
            logger.warning(f"Question {i} has invalid ans value '{q.get('ans')}', skipping")
            continue
        validated.append(q)

    if not validated:
        raise ValueError("AI generated no valid questions. Try different instructions or documents.")

    return validated


# ─────────────────────────────────────────
# Helper: Parse Exam Language
# ─────────────────────────────────────────

def _parse_languages(exam_lang: str):
    """
    Parse the exam language field.
    Supports formats: "English/Hindi", "English-Hindi", "English, Hindi", "English"
    Returns (primary, secondary) tuple.
    """
    if not exam_lang or exam_lang.strip() in ("", "Not Provided"):
        return "English", None

    for sep in ["/", "-", ","]:
        if sep in exam_lang:
            parts = [p.strip() for p in exam_lang.split(sep, 1)]
            if len(parts) == 2 and parts[1]:
                return parts[0], parts[1]

    return exam_lang.strip(), None


# ─────────────────────────────────────────
# Endpoint: Generate Questions with AI
# ─────────────────────────────────────────

@router.post("/{examId}/generate", status_code=status.HTTP_201_CREATED)
async def generate_questions_with_ai(
    examId: str,
    instructions: str = Form(..., description="Instructions for the AI question generator"),
    secondary_language: Optional[str] = Form(None, description="Override secondary language if not set in exam"),
    documents: Optional[List[UploadFile]] = File(None, description="Reference documents (PDF, DOCX, TXT)"),
    db: AsyncSession = Depends(get_db),
):
    """
    Generate exam questions using AI based on instructions and optional documents.
    The AI acts as a Question Upload Agent and returns bilingual MCQ questions.
    Generated questions are automatically saved to the database.
    """
    # ── Validate OpenRouter API key ──
    if not settings.OPENROUTER_API_KEY:
        raise HTTPException(
            status_code=400,
            detail="OpenRouter API key is not configured. Please add OPENROUTER_API_KEY to your .env file. Get a free key at https://openrouter.ai/"
        )

    # ── Fetch exam ──
    result = await db.execute(select(Exam).where(Exam.id == examId))
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    # ── Determine languages ──
    primary_lang, secondary_lang = _parse_languages(exam.exam_lang)

    # Override secondary language if provided (user selected in modal)
    if secondary_language and secondary_language.strip():
        secondary_lang = secondary_language.strip()

    if not secondary_lang:
        raise HTTPException(
            status_code=400,
            detail="Secondary language is required. Please configure the exam language (e.g., 'English/Hindi') or select one in the AI upload modal."
        )

    # ── Extract text from documents ──
    documents_text_parts = []
    if documents:
        valid_docs = [d for d in documents if d and d.filename]
        if len(valid_docs) > MAX_FILES:
            raise HTTPException(
                status_code=400,
                detail=f"Too many files. Maximum {MAX_FILES} documents allowed."
            )

        for doc in valid_docs:
            filename = doc.filename or "unnamed"
            ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

            if ext not in SUPPORTED_EXTENSIONS:
                raise HTTPException(
                    status_code=400,
                    detail=f"Unsupported file type '{ext}' for '{filename}'. Supported: PDF, DOCX, TXT, MD"
                )

            content = await doc.read()
            size_mb = len(content) / (1024 * 1024)
            if size_mb > MAX_FILE_SIZE_MB:
                raise HTTPException(
                    status_code=400,
                    detail=f"File '{filename}' is {size_mb:.1f}MB — maximum allowed is {MAX_FILE_SIZE_MB}MB."
                )

            extracted = extract_text_from_bytes(filename, content)
            if extracted:
                documents_text_parts.append(f"### Document: {filename}\n\n{extracted}")
                logger.info(f"Extracted {len(extracted)} chars from '{filename}'")

    documents_text = "\n\n---\n\n".join(documents_text_parts)
    if documents_text:
        documents_text = truncate_text(documents_text)

    # ── Build prompts ──
    system_prompt = _build_system_prompt(primary_lang, secondary_lang)
    user_prompt = _build_user_prompt(instructions, documents_text)

    logger.info(f"[AI] Generating questions for exam {examId} | {primary_lang}/{secondary_lang} | {len(documents_text_parts)} docs")

    # ── Model fallback list (tried in order if primary fails) ──
    # Live-tested free models as of 2026-06. Update OPENROUTER_MODEL in .env to override primary.
    FALLBACK_MODELS = [
        settings.OPENROUTER_MODEL,
        "google/gemma-4-31b-it:free",
        "nvidia/nemotron-3-super-120b-a12b:free",
        "meta-llama/llama-3.3-70b-instruct:free",
        "google/gemma-4-26b-a4b-it:free",
        "nousresearch/hermes-3-llama-3.1-405b:free",
    ]
    # Deduplicate while preserving order
    seen = set()
    models_to_try = [m for m in FALLBACK_MODELS if not (m in seen or seen.add(m))]

    # ── Call OpenRouter API with fallback ──
    response = None
    last_error = None
    used_model = None

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            for model_id in models_to_try:
                try:
                    logger.info(f"[AI] Trying model: {model_id}")
                    resp = await client.post(
                        f"{settings.OPENROUTER_BASE_URL}/chat/completions",
                        headers={
                            "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
                            "HTTP-Referer": settings.FRONTEND_URL,
                            "X-Title": "viro.exam Question Upload Agent",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": model_id,
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                            "temperature": 0.4,
                            "max_tokens": 8000,
                        },
                    )

                    if resp.status_code == 401:
                        raise HTTPException(status_code=400, detail="Invalid OpenRouter API key. Check your OPENROUTER_API_KEY in .env")

                    if resp.status_code in (404, 429, 503, 502):
                        # Model unavailable or rate-limited — try next
                        logger.warning(f"[AI] Model {model_id} returned {resp.status_code}, trying fallback...")
                        last_error = f"HTTP {resp.status_code} from {model_id}"
                        continue

                    if resp.status_code >= 400:
                        error_body = resp.text[:300]
                        logger.error(f"[AI] Model {model_id} error {resp.status_code}: {error_body}")
                        last_error = f"HTTP {resp.status_code}"
                        continue

                    # Success!
                    response = resp
                    used_model = model_id
                    logger.info(f"[AI] Successfully using model: {model_id}")
                    break

                except httpx.TimeoutException:
                    logger.warning(f"[AI] Model {model_id} timed out, trying fallback...")
                    last_error = f"Timeout on {model_id}"
                    continue

    except httpx.RequestError as e:
        logger.error(f"[AI] Network error calling OpenRouter: {e}")
        raise HTTPException(status_code=502, detail="Could not reach AI service. Check your internet connection.")

    if response is None:
        raise HTTPException(
            status_code=503,
            detail=f"All AI models are currently unavailable or rate-limited. Please try again in a few minutes. Last error: {last_error}"
        )

    resp_data = response.json()


    # ── Extract AI text response ──
    try:
        ai_content = resp_data["choices"][0]["message"]["content"]
    except (KeyError, IndexError) as e:
        logger.error(f"[AI] Unexpected OpenRouter response structure: {resp_data}")
        raise HTTPException(status_code=502, detail="Unexpected response from AI service.")

    logger.info(f"[AI] Received response ({len(ai_content)} chars)")

    # ── Parse questions JSON ──
    try:
        questions_data = _parse_questions_json(ai_content)
    except ValueError as e:
        logger.error(f"[AI] Parse error: {e}\nRaw response (first 1000 chars): {ai_content[:1000]}")
        raise HTTPException(
            status_code=422,
            detail=f"AI response parsing failed: {str(e)}. The model may have returned invalid JSON. Try rephrasing your instructions."
        )

    # ── Save questions to database ──
    saved_questions = []
    for q_data in questions_data:
        new_q = Question(
            exam_id=examId,
            question=q_data["question"],
            que_trans=q_data.get("que_trans", ""),
            option1=q_data["option1"],
            option2=q_data["option2"],
            option3=q_data["option3"],
            option4=q_data["option4"],
            option1t=q_data.get("option1t", ""),
            option2t=q_data.get("option2t", ""),
            option3t=q_data.get("option3t", ""),
            option4t=q_data.get("option4t", ""),
            ans=q_data["ans"],
            photo=None,
        )
        db.add(new_q)
        saved_questions.append(new_q)

    await db.commit()

    # Refresh to get IDs
    for q in saved_questions:
        await db.refresh(q)

    logger.info(f"[AI] Saved {len(saved_questions)} questions to exam {examId}")

    return {
        "message": f"AI successfully generated and saved {len(saved_questions)} questions",
        "generated_count": len(saved_questions),
        "primary_language": primary_lang,
        "secondary_language": secondary_lang,
        "questions": [
            {
                "id": q.id,
                "exam_id": q.exam_id,
                "question": q.question,
                "que_trans": q.que_trans,
                "option1": q.option1,
                "option2": q.option2,
                "option3": q.option3,
                "option4": q.option4,
                "option1t": q.option1t,
                "option2t": q.option2t,
                "option3t": q.option3t,
                "option4t": q.option4t,
                "ans": q.ans,
                "photo": q.photo,
            }
            for q in saved_questions
        ],
    }


# ─────────────────────────────────────────
# Endpoint: Update Exam Secondary Language
# ─────────────────────────────────────────

@router.patch("/{examId}/update-language")
async def update_exam_secondary_language(
    examId: str,
    secondary_language: str = Form(...),
    db: AsyncSession = Depends(get_db),
):
    """
    Update the exam's secondary language setting.
    Called when user selects a secondary language in the AI upload modal.
    """
    result = await db.execute(select(Exam).where(Exam.id == examId))
    exam = result.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    primary_lang, _ = _parse_languages(exam.exam_lang)
    new_lang = f"{primary_lang}/{secondary_language.strip()}"
    exam.exam_lang = new_lang

    await db.commit()
    await db.refresh(exam)

    return {
        "message": "Exam language updated",
        "exam_lang": exam.exam_lang,
    }
