import re
from collections import Counter
from typing import List
from app.schemas.nlp import SpamInfo

PROMO_PATTERNS = [
    re.compile(r"\b(buy now|click here|limited offer|act now|order now|100% free)\b", re.IGNORECASE),
    re.compile(r"\b(dm for promo|follow back|check bio|earn \$\d+|crypto giveaway)\b", re.IGNORECASE),
]
REPEATED_CHAR_RE = re.compile(r"(.)\1{4,}")


def detect_spam(raw_text: str, tokens: List[str], url_count: int) -> SpamInfo:
    score = 0.0
    reasons: List[str] = []

    if url_count >= 2:
        score += 0.35
        reasons.append(f"Contains {url_count} URLs")
    elif url_count == 1 and len(tokens) < 5:
        score += 0.25
        reasons.append("Short text dominated by URL")

    letters = [c for c in raw_text if c.isalpha()]
    if len(letters) >= 12:
        upper_ratio = sum(1 for c in letters if c.isupper()) / len(letters)
        if upper_ratio > 0.65:
            score += 0.25
            reasons.append("Excessive uppercase characters")

    if REPEATED_CHAR_RE.search(raw_text):
        score += 0.15
        reasons.append("Repeated character sequences")

    if len(tokens) >= 6:
        counts = Counter(tokens)
        most_common_word, freq = counts.most_common(1)[0]
        if freq / len(tokens) > 0.45:
            score += 0.3
            reasons.append(f"Excessive repetition of '{most_common_word}'")

    for pattern in PROMO_PATTERNS:
        if pattern.search(raw_text):
            score += 0.35
            reasons.append("Contains promotional spam phrases")
            break

    clamped = round(min(1.0, score), 4)
    return SpamInfo(
        is_spam=clamped >= 0.55,
        score=clamped,
        reasons=reasons,
    )
