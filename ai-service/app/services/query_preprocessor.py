import re
import unicodedata


_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200d\ufeff]")
_WHITESPACE_RE = re.compile(r"\s+")


def normalize_query(query: str) -> str:
    """
    Preprocesses and normalizes user queries for dense, sparse, and cross-encoder retrieval
    while preserving identifiers, casing hints, decimals, and technical tokens.
    """
    if not query:
        return ""

    normalized = unicodedata.normalize("NFKC", query)
    normalized = _CONTROL_CHARS_RE.sub(" ", normalized)
    normalized = _WHITESPACE_RE.sub(" ", normalized).strip()
    return normalized
