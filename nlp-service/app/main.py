from fastapi import FastAPI
from app.api.analyze import router as analyze_router
from app.core.config import settings
from app.core.logging import logger
from app.models.registry import model_registry


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="NLP and Sentiment Analysis Microservice for SentimentPulse",
    )

    @app.get("/health", tags=["Health"])
    async def health_check():
        return {
            "status": "ok",
            "service": "sentimentpulse-nlp",
            "models": model_registry.status(),
            "sentiment_model": settings.sentiment_model,
            "emotion_model": settings.emotion_model,
        }

    app.include_router(analyze_router)
    logger.info("FastAPI NLP application initialized with /api/v1/analyze routes")
    return app


app = create_app()
