from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "SentimentPulse NLP Service"
    host: str = "0.0.0.0"
    port: int = 8000
    log_level: str = "INFO"

    sentiment_model: str = "cardiffnlp/twitter-roberta-base-sentiment-latest"
    emotion_model: str = "j-hartmann/emotion-english-distilroberta-base"
    spacy_model: str = "en_core_web_sm"

    max_text_length: int = 512
    mixed_sentiment_threshold: float = 0.12
    device: str = "auto"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
