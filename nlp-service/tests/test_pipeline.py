from fastapi.testclient import TestClient
from app.main import app
from app.models.registry import model_registry
from app.pipeline.language import detect_language
from app.pipeline.preprocessor import clean_and_preprocess
from app.pipeline.spam import detect_spam


def _stub_sentiment_pipeline(text: str):
    lowered = text.lower()
    if any(w in lowered for w in ("excellent", "love", "amazing", "great")):
        return [[{"label": "positive", "score": 0.91}, {"label": "neutral", "score": 0.06}, {"label": "negative", "score": 0.03}]]
    if any(w in lowered for w in ("disappointing", "bad", "terrible", "overheating", "slow")):
        return [[{"label": "negative", "score": 0.89}, {"label": "neutral", "score": 0.08}, {"label": "positive", "score": 0.03}]]
    return [[{"label": "neutral", "score": 0.80}, {"label": "positive", "score": 0.12}, {"label": "negative", "score": 0.08}]]


def _stub_emotion_pipeline(text: str):
    lowered = text.lower()
    if any(w in lowered for w in ("love", "excellent", "amazing", "great")):
        return [[{"label": "joy", "score": 0.82}, {"label": "surprise", "score": 0.09}, {"label": "anger", "score": 0.02}, {"label": "sadness", "score": 0.02}, {"label": "fear", "score": 0.01}, {"label": "disgust", "score": 0.01}, {"label": "neutral", "score": 0.03}]]
    if "disappointing" in lowered or "terrible" in lowered:
        return [[{"label": "anger", "score": 0.65}, {"label": "sadness", "score": 0.22}, {"label": "disgust", "score": 0.08}, {"label": "joy", "score": 0.01}, {"label": "fear", "score": 0.02}, {"label": "surprise", "score": 0.01}, {"label": "neutral", "score": 0.01}]]
    return [[{"label": "neutral", "score": 0.75}, {"label": "joy", "score": 0.10}, {"label": "anger", "score": 0.05}, {"label": "sadness", "score": 0.04}, {"label": "fear", "score": 0.02}, {"label": "surprise", "score": 0.02}, {"label": "disgust", "score": 0.02}]]


client = TestClient(app)


def test_preprocessor_strips_html_and_urls():
    prep = clean_and_preprocess(
        "<p>Loving the #iPhone17 camera! Check https://example.com/review for details.</p>"
    )
    assert "<p>" not in prep.cleaned_text
    assert "https://example.com" not in prep.cleaned_text
    assert "#iPhone17" in prep.hashtags
    assert "camera" in prep.filtered_tokens
    assert prep.url_count == 1


def test_language_detection_en_hi_mr():
    assert detect_language("The camera quality is amazing on this phone.") == "en"
    assert detect_language("यह फोन बहुत अच्छा है और कैमरा शानदार है") == "hi"
    assert detect_language("हा फोन खूप छान आहे आणि कॅमेरा उत्तम आहे") == "mr"


def test_spam_detection():
    clean = detect_spam("Battery lasts all day with normal usage.", ["battery", "lasts", "day"], 0)
    assert clean.is_spam is False

    spammy = detect_spam(
        "BUY NOW!!! CLICK HERE https://spam.io https://bit.ly/promo",
        ["buy", "now", "click", "here"],
        2,
    )
    assert spammy.is_spam is True
    assert len(spammy.reasons) >= 2


def test_analyze_endpoint_with_aspect_based_mixed_sentiment():
    model_registry.set_pipelines(
        sentiment_pipeline=_stub_sentiment_pipeline,
        emotion_pipeline=_stub_emotion_pipeline,
    )

    res = client.post(
        "/api/v1/analyze",
        json={
            "text": "The camera is excellent, but battery backup is disappointing. #iPhone17"
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["sentiment"] == "Mixed"
    assert data["language"] == "en"
    assert "#iPhone17" in data["hashtags"]

    aspect_map = {a["aspect"]: a["sentiment"] for a in data["aspects"]}
    assert aspect_map["Camera"] == "Positive"
    assert aspect_map["Battery"] == "Negative"


def test_batch_analyze_and_validation_errors():
    model_registry.set_pipelines(
        sentiment_pipeline=_stub_sentiment_pipeline,
        emotion_pipeline=_stub_emotion_pipeline,
    )

    bad = client.post("/api/v1/analyze", json={"text": "   "})
    assert bad.status_code == 422

    batch = client.post(
        "/api/v1/analyze/batch",
        json={
            "items": [
                {"id": "p1", "text": "Amazing display and great design!"},
                {"id": "p2", "text": "Terrible overheating while charging."},
            ]
        },
    )
    assert batch.status_code == 200
    payload = batch.json()
    assert payload["total"] == 2
    assert payload["results"][0]["id"] == "p1"
    assert payload["results"][0]["sentiment"] == "Positive"
    assert payload["results"][0]["dominant_emotion"] == "joy"
    assert payload["results"][1]["id"] == "p2"
    assert payload["results"][1]["sentiment"] == "Negative"
    assert payload["results"][1]["dominant_emotion"] == "anger"
