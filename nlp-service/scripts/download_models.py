"""Helper script to pre-download Hugging Face, spaCy, and NLTK assets locally."""
import nltk
import subprocess
import sys
from app.core.config import settings
from app.models.registry import model_registry


def main() -> None:
    print("Downloading NLTK corpora (stopwords, punkt_tab)...")
    nltk.download("stopwords", quiet=True)
    nltk.download("punkt_tab", quiet=True)

    print(f"Downloading spaCy model: {settings.spacy_model}...")
    subprocess.run(
        [sys.executable, "-m", "spacy", "download", settings.spacy_model],
        check=False,
    )

    print(f"Pre-loading Hugging Face sentiment model: {settings.sentiment_model}...")
    model_registry.get_sentiment_pipeline()

    print(f"Pre-loading Hugging Face emotion model: {settings.emotion_model}...")
    model_registry.get_emotion_pipeline()

    print("All NLP models downloaded and cached successfully.")


if __name__ == "__main__":
    main()
