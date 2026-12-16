from typing import Dict, List, Tuple
from app.core.config import settings
from app.models.registry import model_registry
from app.schemas.nlp import SentimentLabel, SentimentScores


LABEL_ALIASES = {
    "positive": "positive",
    "pos": "positive",
    "label_2": "positive",
    "5 stars": "positive",
    "4 stars": "positive",
    "negative": "negative",
    "neg": "negative",
    "label_0": "negative",
    "1 star": "negative",
    "2 stars": "negative",
    "neutral": "neutral",
    "neu": "neutral",
    "label_1": "neutral",
    "3 stars": "neutral",
}


def _normalize_raw_scores(raw_predictions: List[dict]) -> SentimentScores:
    buckets: Dict[str, float] = {"positive": 0.0, "negative": 0.0, "neutral": 0.0}
    for item in raw_predictions:
        raw_label = str(item.get("label", "")).strip().lower()
        score = float(item.get("score", 0.0))
        mapped = LABEL_ALIASES.get(raw_label)
        if mapped:
            buckets[mapped] += score

    total = sum(buckets.values())
    if total > 0:
        for key in buckets:
            buckets[key] = round(buckets[key] / total, 4)

    return SentimentScores(
        positive=buckets["positive"],
        negative=buckets["negative"],
        neutral=buckets["neutral"],
    )


def classify_sentiment(
    text: str,
    aspect_sentiments: List[SentimentLabel] | None = None,
) -> Tuple[SentimentLabel, float, SentimentScores]:
    clf = model_registry.get_sentiment_pipeline()
    raw = clf(text)

    # Hugging Face top_k=None returns [[{label, score}, ...]] for single string
    predictions = raw[0] if raw and isinstance(raw[0], list) else raw
    scores = _normalize_raw_scores(predictions)

    has_contrasting_aspects = bool(
        aspect_sentiments
        and "Positive" in aspect_sentiments
        and "Negative" in aspect_sentiments
    )

    is_close_mixed = (
        scores.positive >= 0.28
        and scores.negative >= 0.28
        and abs(scores.positive - scores.negative) <= settings.mixed_sentiment_threshold
    )

    if has_contrasting_aspects or is_close_mixed:
        mixed_conf = round(max(scores.positive, scores.negative), 4)
        return "Mixed", mixed_conf, scores

    label_map = {
        "Positive": scores.positive,
        "Negative": scores.negative,
        "Neutral": scores.neutral,
    }
    best_label = max(label_map, key=label_map.get)
    return best_label, round(label_map[best_label], 4), scores
