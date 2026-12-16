from collections import Counter
from typing import List, Tuple
from app.models.registry import model_registry
from app.pipeline.preprocessor import STOPWORDS


def extract_keywords_and_phrases(
    cleaned_text: str,
    filtered_tokens: List[str],
    top_k: int = 8,
) -> Tuple[List[str], List[str]]:
    if not cleaned_text:
        return [], []

    token_counts = Counter(filtered_tokens)
    keywords: List[str] = [word for word, _ in token_counts.most_common(top_k)]

    phrases: List[str] = []
    nlp = model_registry.get_spacy_nlp()
    doc = nlp(cleaned_text)

    if doc.has_annotation("DEP"):
        seen_phrases = set()
        for chunk in doc.noun_chunks:
            phrase = " ".join(
                t.text.lower()
                for t in chunk
                if not t.is_stop and not t.is_punct and len(t.text) > 1
            ).strip()
            if phrase and " " in phrase and phrase not in seen_phrases:
                seen_phrases.add(phrase)
                phrases.append(phrase)
                if len(phrases) >= top_k:
                    break

    # Fallback bigram extraction when spaCy statistical model isn't loaded or yields few chunks
    if len(phrases) < 3 and len(filtered_tokens) >= 2:
        bigrams = [
            f"{filtered_tokens[i]} {filtered_tokens[i + 1]}"
            for i in range(len(filtered_tokens) - 1)
            if filtered_tokens[i] not in STOPWORDS and filtered_tokens[i + 1] not in STOPWORDS
        ]
        for bg, _ in Counter(bigrams).most_common(top_k):
            if bg not in phrases:
                phrases.append(bg)
                if len(phrases) >= top_k:
                    break

    return keywords, phrases[:top_k]
