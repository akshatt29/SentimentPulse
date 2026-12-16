import re
from typing import Optional
from langdetect import DetectorFactory, LangDetectException, detect

DetectorFactory.seed = 0

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
MARATHI_MARKERS = {"आहे", "आहेत", "नाही", "खूप", "छान", "माझा", "माझी", "तुम्ही", "असून", "झाले", "कसे"}
HINDI_MARKERS = {"है", "हैं", "नहीं", "बहुत", "अच्छा", "मेरा", "मेरी", "आप", "और", "कैसे", "था", "थी"}


def detect_language(text: str, hint: Optional[str] = None) -> str:
    if hint and len(hint.strip()) in (2, 3):
        return hint.strip().lower()

    if not text or len(text.strip()) < 3:
        return "en"

    if DEVANAGARI_RE.search(text):
        words = set(text.split())
        mr_hits = len(words.intersection(MARATHI_MARKERS))
        hi_hits = len(words.intersection(HINDI_MARKERS))
        if mr_hits > hi_hits:
            return "mr"
        return "hi"

    try:
        lang = detect(text)
        return lang or "en"
    except LangDetectException:
        return "en"
