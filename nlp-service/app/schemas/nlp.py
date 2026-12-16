from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


SentimentLabel = Literal["Positive", "Negative", "Neutral", "Mixed"]
EmotionLabel = Literal["joy", "anger", "sadness", "fear", "surprise", "disgust", "neutral"]


class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000, description="Raw social media post or review text")
    language_hint: Optional[str] = Field(default=None, max_length=16)
    target_aspects: Optional[List[str]] = Field(default=None, description="Optional domain aspects to prioritize")

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Text cannot be empty or whitespace only.")
        return stripped


class BatchAnalyzeItem(AnalyzeRequest):
    id: Optional[str] = Field(default=None, description="Optional correlation ID from backend")


class BatchAnalyzeRequest(BaseModel):
    items: List[BatchAnalyzeItem] = Field(..., min_length=1, max_length=100)


class SentimentScores(BaseModel):
    positive: float = Field(..., ge=0.0, le=1.0)
    negative: float = Field(..., ge=0.0, le=1.0)
    neutral: float = Field(..., ge=0.0, le=1.0)


class EmotionScores(BaseModel):
    joy: float = Field(0.0, ge=0.0, le=1.0)
    anger: float = Field(0.0, ge=0.0, le=1.0)
    sadness: float = Field(0.0, ge=0.0, le=1.0)
    fear: float = Field(0.0, ge=0.0, le=1.0)
    surprise: float = Field(0.0, ge=0.0, le=1.0)
    disgust: float = Field(0.0, ge=0.0, le=1.0)


class AspectSentiment(BaseModel):
    aspect: str
    sentiment: SentimentLabel
    confidence: float = Field(..., ge=0.0, le=1.0)
    snippet: str = ""


class SpamInfo(BaseModel):
    is_spam: bool
    score: float = Field(..., ge=0.0, le=1.0)
    reasons: List[str] = Field(default_factory=list)


class AnalyzeResponse(BaseModel):
    id: Optional[str] = None
    original_text: str
    cleaned_text: str
    tokens: List[str]
    language: str
    sentiment: SentimentLabel
    confidence: float = Field(..., ge=0.0, le=1.0)
    scores: SentimentScores
    dominant_emotion: EmotionLabel
    emotions: EmotionScores
    keywords: List[str]
    phrases: List[str]
    hashtags: List[str]
    aspects: List[AspectSentiment]
    spam: SpamInfo
    model_version: str
    processing_time_ms: float


class BatchAnalyzeResponse(BaseModel):
    results: List[AnalyzeResponse]
    total: int
