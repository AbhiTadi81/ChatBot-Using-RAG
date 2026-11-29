import re


_OBJECT_ID_PATTERN = re.compile(r"^[a-fA-F0-9]{24}$")


def conversation_namespace(conversation_id: str) -> str:
    if not _OBJECT_ID_PATTERN.fullmatch(conversation_id or ""):
        raise ValueError("A valid conversation ID is required for vector operations.")
    return f"conversation_{conversation_id.lower()}"
