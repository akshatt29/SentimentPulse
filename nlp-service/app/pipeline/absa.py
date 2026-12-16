import re
from typing import Dict, List, Optional
from app.models.registry import model_registry
from app.pipeline.sentiment import classify_sentiment
from app.schemas.nlp import AspectSentiment

CLAUSE_SPLIT_RE = re.compile(
    r"(?:\bbut\b|\bhowever\b|\balthough\b|\bthough\b|\byet\b|\bwhile\b|[,.;!?])",
    re.IGNORECASE,
)

COMMON_ASPECTS: Dict[str, List[str]] = {
    "camera": ["camera", "photo", "photos", "video", "selfie", "zoom", "lens", "night mode"],
    "battery": ["battery", "battery backup", "battery life", "backup", "charging", "charger"],
    "display": ["display", "screen", "oled", "brightness", "refresh rate", "resolution"],
    "performance": ["performance", "speed", "processor", "chip", "lag", "smooth", "gaming", "ram"],
    "price": ["price", "pricing", "cost", "value", "expensive", "cheap", "overpriced", "budget"],
    "design": ["design", "build", "weight", "look", "looks", "titanium", "finish", "ergonomics"],
    "audio": ["audio", "sound", "speaker", "speakers", "mic", "microphone"],
    "software": ["software", "ios", "android", "os", "ui", "update", "updates", "bug", "bugs"],
    "thermal": ["heating", "overheating", "heat", "warm", "hot", "thermals"],
    "delivery": ["delivery", "shipping", "packaging", "courier", "arrived"],
    "support": ["support", "service", "customer service", "warranty", "refund", "replacement"],
}


def _find_aspects_in_clause(clause: str, target_aspects: Optional[List[str]] = None) -> List[str]:
    lowered = clause.lower()
    found: List[str] = []

    if target_aspects:
        for aspect in target_aspects:
            clean = aspect.strip().lower()
            if clean and re.search(rf"\b{re.escape(clean)}\b", lowered):
                found.append(clean)

    for canonical, aliases in COMMON_ASPECTS.items():
        if canonical in found:
            continue
        if any(re.search(rf"\b{re.escape(alias)}\b", lowered) for alias in aliases):
            found.append(canonical)

    # Also inspect spaCy noun subjects if statistical parser is available and nothing matched
    if not found:
        nlp = model_registry.get_spacy_nlp()
        doc = nlp(clause)
        if doc.has_annotation("POS"):
            for token in doc:
                if token.pos_ in ("NOUN", "PROPN") and token.dep_ in ("nsubj", "dobj") and len(token.text) > 2:
                    candidate = token.lemma_.lower()
                    if candidate not in found:
                        found.append(candidate)
                        break

    return found


def analyze_aspects(
    cleaned_text: str,
    target_aspects: Optional[List[str]] = None,
) -> List[AspectSentiment]:
    if not cleaned_text:
        return []

    clauses = [c.strip() for c in CLAUSE_SPLIT_RE.split(cleaned_text) if c and len(c.strip()) > 3]
    if not clauses:
        clauses = [cleaned_text]

    results: List[AspectSentiment] = []
    seen_aspects = set()

    for clause in clauses:
        aspects = _find_aspects_in_clause(clause, target_aspects=target_aspects)
        if not aspects:
            continue

        label, conf, _scores = classify_sentiment(clause)
        for aspect in aspects:
            if aspect in seen_aspects:
                continue
            seen_aspects.add(aspect)
            results.append(
                AspectSentiment(
                    aspect=aspect.title(),
                    sentiment=label,
                    confidence=conf,
                    snippet=clause[:180],
                )
            )

    return results
