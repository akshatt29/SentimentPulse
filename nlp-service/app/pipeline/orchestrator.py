import time
from app.core.config import settings
from app.pipeline.absa import analyze_aspects
from app.pipeline.emotion import detect_emotions
from app.pipeline.keywords import extract_keywords_and_phrases
from app.pipeline.language import detect_language
from app.pipeline.preprocessor import clean_and_preprocess
from app.pipeline.sentiment import classify_sentiment
from app.pipeline.spam import detect_spam
from app.schemas.nlp import AnalyzeRequest, AnalyzeResponse


def run_nlp_pipeline(req: AnalyzeRequest, item_id: str | None = None) -> AnalyzeResponse:
    started = time.perf_counter()

    # Steps 2-5: Clean, strip URLs/HTML, tokenize, preprocess
    prep = clean_and_preprocess(req.text)
    inference_text = prep.cleaned_text or req.text.strip()

    # Step 6: Detect language
    language = detect_language(inference_text, hint=req.language_hint)

    # Step 11: Aspect-based sentiment analysis (also informs Mixed sentiment)
    aspects = analyze_aspects(inference_text, target_aspects=req.target_aspects)
    aspect_labels = [a.sentiment for a in aspects]

    # Steps 7-8: Sentiment classification & confidence scores
    sentiment_label, confidence, sentiment_scores = classify_sentiment(
        inference_text,
        aspect_sentiments=aspect_labels,
    )

    # Step 9: Keyword, phrase & hashtag extraction
    keywords, phrases = extract_keywords_and_phrases(inference_text, prep.filtered_tokens)

    # Step 10: Emotion detection
    dominant_emotion, emotion_scores = detect_emotions(inference_text)

    # Spam detection
    spam_info = detect_spam(req.text, prep.tokens, prep.url_count)

    elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)

    return AnalyzeResponse(
        id=item_id,
        original_text=req.text,
        cleaned_text=prep.cleaned_text,
        tokens=prep.tokens,
        language=language,
        sentiment=sentiment_label,
        confidence=confidence,
        scores=sentiment_scores,
        dominant_emotion=dominant_emotion,
        emotions=emotion_scores,
        keywords=keywords,
        phrases=phrases,
        hashtags=prep.hashtags,
        aspects=aspects,
        spam=spam_info,
        model_version=settings.sentiment_model,
        processing_time_ms=elapsed_ms,
    )
