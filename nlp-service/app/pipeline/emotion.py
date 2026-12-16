from typing import Dict, List, Tuple
from app.models.registry import model_registry
from app.schemas.nlp import EmotionLabel, EmotionScores

TARGET_EMOTIONS = ("joy", "anger", "sadness", "fear", "surprise", "disgust")

EMOTION_ALIASES = {
    "joy": "joy",
    "happiness": "joy",
    "love": "joy",
    "anger": "anger",
    "annoyance": "anger",
    "sadness": "sadness",
    "grief": "sadness",
    "fear": "fear",
    "nervousness": "fear",
    "surprise": "surprise",
    "disgust": "disgust",
    "neutral": "neutral",
}


def detect_emotions(text: str) -> Tuple[EmotionLabel, EmotionScores]:
    clf = model_registry.get_emotion_pipeline()
    raw = clf(text)
    predictions: List[dict] = raw[0] if raw and isinstance(raw[0], list) else raw

    scores: Dict[str, float] = {emotion: 0.0 for emotion in TARGET_EMOTIONS}
    neutral_score = 0.0

    for item in predictions:
        raw_label = str(item.get("label", "")).strip().lower()
        val = float(item.get("score", 0.0))
        mapped = EMOTION_ALIASES.get(raw_label)
        if mapped == "neutral":
            neutral_score = max(neutral_score, val)
        elif mapped in scores:
            scores[mapped] = round(max(scores[mapped], val), 4)

    top_emotion = max(scores, key=scores.get)
    top_val = scores[top_emotion]

    dominant: EmotionLabel = "neutral" if (neutral_score > top_val or top_val < 0.15) else top_emotion  # type: ignore[assignment]
    return dominant, EmotionScores(**scores)
