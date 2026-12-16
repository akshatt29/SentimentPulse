from typing import Optional
import spacy
from transformers import pipeline
from app.core.config import settings
from app.core.logging import logger


class ModelLoadError(RuntimeError):
    """Raised when a required pretrained NLP model cannot be loaded."""


class ModelRegistry:
    """
    Lazy, swappable registry for Hugging Face sentiment/emotion pipelines and spaCy.
    Allows models to be replaced via environment configuration or swapped in tests.
    """

    def __init__(self) -> None:
        self._sentiment_pipeline = None
        self._emotion_pipeline = None
        self._spacy_nlp = None

    def _resolve_device(self) -> int:
        if settings.device == "cpu":
            return -1
        if settings.device.isdigit():
            return int(settings.device)
        try:
            import torch
            return 0 if torch.cuda.is_available() else -1
        except Exception:
            return -1

    def get_sentiment_pipeline(self):
        if self._sentiment_pipeline is None:
            try:
                device = self._resolve_device()
                logger.info(f"Loading sentiment model: {settings.sentiment_model} (device={device})")
                self._sentiment_pipeline = pipeline(
                    task="sentiment-analysis",
                    model=settings.sentiment_model,
                    tokenizer=settings.sentiment_model,
                    top_k=None,
                    truncation=True,
                    max_length=settings.max_text_length,
                    device=device,
                )
            except Exception as exc:
                logger.error(f"Failed to load sentiment model {settings.sentiment_model}: {exc}")
                raise ModelLoadError(
                    f"Sentiment model '{settings.sentiment_model}' could not be loaded: {exc}"
                ) from exc
        return self._sentiment_pipeline

    def get_emotion_pipeline(self):
        if self._emotion_pipeline is None:
            try:
                device = self._resolve_device()
                logger.info(f"Loading emotion model: {settings.emotion_model} (device={device})")
                self._emotion_pipeline = pipeline(
                    task="text-classification",
                    model=settings.emotion_model,
                    tokenizer=settings.emotion_model,
                    top_k=None,
                    truncation=True,
                    max_length=settings.max_text_length,
                    device=device,
                )
            except Exception as exc:
                logger.error(f"Failed to load emotion model {settings.emotion_model}: {exc}")
                raise ModelLoadError(
                    f"Emotion model '{settings.emotion_model}' could not be loaded: {exc}"
                ) from exc
        return self._emotion_pipeline

    def get_spacy_nlp(self):
        if self._spacy_nlp is None:
            try:
                self._spacy_nlp = spacy.load(settings.spacy_model)
                logger.info(f"Loaded spaCy model: {settings.spacy_model}")
            except Exception:
                logger.warning(
                    f"spaCy model '{settings.spacy_model}' not found locally; falling back to blank English pipeline."
                )
                nlp = spacy.blank("en")
                if "sentencizer" not in nlp.pipe_names:
                    nlp.add_pipe("sentencizer")
                self._spacy_nlp = nlp
        return self._spacy_nlp

    def set_pipelines(
        self,
        sentiment_pipeline=None,
        emotion_pipeline=None,
        spacy_nlp=None,
    ) -> None:
        if sentiment_pipeline is not None:
            self._sentiment_pipeline = sentiment_pipeline
        if emotion_pipeline is not None:
            self._emotion_pipeline = emotion_pipeline
        if spacy_nlp is not None:
            self._spacy_nlp = spacy_nlp

    def status(self) -> dict:
        return {
            "sentiment_model": settings.sentiment_model,
            "sentiment_loaded": self._sentiment_pipeline is not None,
            "emotion_model": settings.emotion_model,
            "emotion_loaded": self._emotion_pipeline is not None,
            "spacy_model": settings.spacy_model,
            "spacy_loaded": self._spacy_nlp is not None,
        }


model_registry = ModelRegistry()
