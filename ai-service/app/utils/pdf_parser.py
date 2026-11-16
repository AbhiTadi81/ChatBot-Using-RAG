from typing import List, Dict, Any
from pathlib import Path
from pypdf import PdfReader
from app.utils.text_cleaner import clean_text
from app.core.logging import logger

def parse_pdf(file_path: str) -> List[Dict[str, Any]]:
    """
    Extracts text per page from a PDF file.
    Returns a list of dicts: [{"page": int, "text": str}]
    """
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"PDF file not found at {file_path}")

    pages_data = []
    try:
        reader = PdfReader(str(path))
        total_pages = len(reader.pages)
        logger.info(f"Parsing PDF '{path.name}' with {total_pages} pages")

        for idx, page in enumerate(reader.pages):
            raw_text = page.extract_text() or ""
            cleaned = clean_text(raw_text)
            if cleaned:
                pages_data.append({
                    "page": idx + 1,
                    "text": cleaned
                })
    except Exception as e:
        logger.error(f"Error parsing PDF with pypdf: {e}")
        # Try fallback using pymupdf if available
        try:
            import fitz
            doc = fitz.open(str(path))
            for idx, page in enumerate(doc):
                raw_text = page.get_text() or ""
                cleaned = clean_text(raw_text)
                if cleaned:
                    pages_data.append({
                        "page": idx + 1,
                        "text": cleaned
                    })
        except Exception as e2:
            logger.error(f"Fallback PyMuPDF parser error: {e2}")
            raise e

    return pages_data

