"""
Excel parsing utilities for bulk question and candidate uploads.
Uses openpyxl for reading .xlsx files and extracting embedded images.
"""
import io
from typing import List, Dict, Optional, Tuple
from openpyxl import load_workbook
from openpyxl.drawing.image import Image as XlImage
from app.utils.file_utils import save_bytes_as_image


def _normalize_answer(raw) -> Optional[str]:
    """
    Normalises the answer cell value to one of: option1, option2, option3, option4.

    Accepted input formats (case-insensitive, strip whitespace):
      Integer / float : 1, 2, 3, 4  (or 1.0, 2.0 …)
      Letter          : A, B, C, D
      Spelled option  : option1, option 1, Option A, opt1, etc.
    Returns None if the value cannot be mapped.
    """
    if raw is None:
        return None

    # Handle numeric types directly
    try:
        n = int(float(str(raw).strip()))
        if 1 <= n <= 4:
            return f"option{n}"
        return None
    except (ValueError, TypeError):
        pass

    s = str(raw).strip().lower().replace(" ", "")

    mapping = {
        # Letter labels
        "a": "option1", "b": "option2", "c": "option3", "d": "option4",
        # Numeric strings
        "1": "option1", "2": "option2", "3": "option3", "4": "option4",
        # Spelled out
        "option1": "option1", "option2": "option2", "option3": "option3", "option4": "option4",
        "optiona": "option1", "optionb": "option2", "optionc": "option3", "optiond": "option4",
        "opt1": "option1", "opt2": "option2", "opt3": "option3", "opt4": "option4",
    }
    return mapping.get(s)


def extract_embedded_images(workbook, sheet_name: Optional[str] = None) -> Dict[int, str]:
    """
    Extracts embedded images from an Excel worksheet and saves them to disk.
    Returns a dict mapping row_number → saved_image_path.
    
    Images are anchored to cells; we map by the row of the anchor cell.
    """
    ws = workbook.active if not sheet_name else workbook[sheet_name]
    image_map: Dict[int, str] = {}

    if not hasattr(ws, "_images"):
        return image_map

    for img in ws._images:
        try:
            # Get the image anchor row
            anchor = img.anchor
            if hasattr(anchor, "_from"):
                row = anchor._from.row + 1  # openpyxl rows are 0-indexed in anchor
            elif hasattr(anchor, "row"):
                row = anchor.row
            else:
                continue

            # Read image data
            img_data = img._data()
            if img_data:
                saved_path = save_bytes_as_image(img_data, subfolder="questions")
                image_map[row] = saved_path
        except Exception:
            continue

    return image_map


def parse_questions_from_excel(file_path: str) -> List[dict]:
    """
    Parses questions from an Excel file.

    Expected column layout (1-indexed) — matches the provided 'Question Sheet.xlsx':
      1:  Question (primary language)
      2:  Question translation / other language
      3:  Option 1 (primary)
      4:  Option 2 (primary)
      5:  Option 3 (primary)
      6:  Option 4 (primary)
      7:  Option 1 (other language)
      8:  Option 2 (other language)
      9:  Option 3 (other language)
      10: Option 4 (other language)
      11: Answer in option number (1/2/3/4  OR  A/B/C/D  OR  option1-4)
      12: Photo path (text, optional — embedded images are also extracted)

    Row 1 is the header row and is skipped.
    Embedded images are extracted and mapped to their anchor rows.
    """
    wb = load_workbook(file_path, data_only=True)
    ws = wb.active

    # Extract embedded images mapped by row number
    image_map = extract_embedded_images(wb)

    questions = []
    skipped = 0
    for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        if not any(v is not None for v in row):
            continue

        try:
            # Safely read each column (sheet may have fewer than 12 cols)
            def cell(i): return row[i] if i < len(row) else None

            raw_ans = cell(10)  # Column 11 (0-indexed: 10)
            normalized_ans = _normalize_answer(raw_ans)

            if not normalized_ans:
                # Skip rows with unparseable answer — log and continue
                skipped += 1
                continue

            question_text = str(cell(0) or "").strip()
            if not question_text:
                skipped += 1
                continue

            question_data = {
                "question":  question_text,
                "que_trans": str(cell(1) or "").strip(),
                "option1":   str(cell(2) or "").strip(),
                "option2":   str(cell(3) or "").strip(),
                "option3":   str(cell(4) or "").strip(),
                "option4":   str(cell(5) or "").strip(),
                "option1t":  str(cell(6) or "").strip(),
                "option2t":  str(cell(7) or "").strip(),
                "option3t":  str(cell(8) or "").strip(),
                "option4t":  str(cell(9) or "").strip(),
                "ans":       normalized_ans,
                # Prefer embedded image; fall back to text path in col 12
                "photo":     image_map.get(row_idx) or (str(cell(11)).strip() if cell(11) else None),
            }

            # Require at least two options
            filled_options = sum(1 for k in ["option1","option2","option3","option4"] if question_data[k])
            if filled_options < 2:
                skipped += 1
                continue

            questions.append(question_data)
        except (IndexError, TypeError):
            skipped += 1
            continue

    wb.close()

    if skipped:
        print(f"[excel_utils] Skipped {skipped} invalid/incomplete rows during import.")

    return questions


def parse_candidates_from_excel(file_path: str) -> List[dict]:
    """
    Parses candidates from an Excel file.
    
    Expected column layout (1-indexed):
    1: Candidate Name
    2: Roll Number (integer)
    3: Email ID (supports hyperlink-formatted cells)
    
    Row 1 is the header row and is skipped.
    Embedded images are used as candidate profile photos.
    """
    wb = load_workbook(file_path, data_only=True)
    ws = wb.active

    # Extract candidate photos mapped by row number
    image_map = extract_embedded_images(wb)

    candidates = []
    for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        if not any(row):
            continue

        try:
            name = str(row[0] or "").strip()
            roll_no_raw = row[1]
            email_raw = row[2]

            # Validate roll number is a valid integer
            try:
                roll_no = int(roll_no_raw)
            except (ValueError, TypeError):
                continue  # Skip invalid rows silently

            # Handle hyperlink-formatted email cells
            email = str(email_raw or "").strip()
            if not email or "@" not in email:
                continue

            # Extract photo if embedded
            photo_path = image_map.get(row_idx)

            if name and email:
                candidates.append({
                    "name": name,
                    "roll_no": roll_no,
                    "email": email.lower(),
                    "photo": photo_path,
                })
        except (IndexError, TypeError):
            continue

    wb.close()
    return candidates
