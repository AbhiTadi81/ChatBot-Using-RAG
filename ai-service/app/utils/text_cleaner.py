import re

_noise_re = re.compile(r"^(fig|figure|table|image)\b.*$", re.IGNORECASE | re.MULTILINE)
_multiple_spaces = re.compile(r"[ \t]+")
_multiple_newlines = re.compile(r"\n{3,}")

def clean_text(text: str) -> str:
    """Preserves original cleaning regex from gemini_geminiBot.py and strips excessive whitespace."""
    if not text:
        return ""
    cleaned = _noise_re.sub("", text)
    cleaned = _multiple_spaces.sub(" ", cleaned)
    cleaned = _multiple_newlines.sub("\n\n", cleaned)
    return cleaned.strip()

def correct_sentence(text: str) -> str:
    try:
        from textblob import TextBlob
        return str(TextBlob(text).correct())
    except Exception:
        return text

