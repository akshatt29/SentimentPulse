import html
import re
from dataclasses import dataclass
from typing import List, Set
from bs4 import BeautifulSoup
from nltk.tokenize import RegexpTokenizer

URL_PATTERN = re.compile(r"(https?://\S+|www\.\S+)", re.IGNORECASE)
HASHTAG_PATTERN = re.compile(r"#([A-Za-z0-9_\u0900-\u097F]+)")
MENTION_PATTERN = re.compile(r"@([A-Za-z0-9_]+)")
WHITESPACE_PATTERN = re.compile(r"\s+")

DEFAULT_STOPWORDS: Set[str] = {
    "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by",
    "can", "could", "did", "do", "does", "doing", "done", "for", "from", "get",
    "got", "had", "has", "have", "having", "he", "her", "here", "hers", "him",
    "his", "how", "i", "if", "in", "into", "is", "it", "its", "just", "like",
    "me", "more", "most", "my", "no", "not", "now", "of", "on", "or", "other",
    "our", "out", "over", "really", "so", "some", "such", "than", "that", "the",
    "their", "them", "then", "there", "these", "they", "this", "those", "through",
    "to", "too", "up", "very", "was", "we", "were", "what", "when", "where",
    "which", "while", "who", "will", "with", "would", "you", "your", "rt", "amp",
}

TOKENIZER = RegexpTokenizer(r"[A-Za-z0-9\u0900-\u097F']+")


def _load_stopwords() -> Set[str]:
    try:
        from nltk.corpus import stopwords
        return DEFAULT_STOPWORDS.union(set(stopwords.words("english")))
    except LookupError:
        return DEFAULT_STOPWORDS


STOPWORDS = _load_stopwords()


@dataclass
class PreprocessedText:
    original_text: str
    cleaned_text: str
    tokens: List[str]
    filtered_tokens: List[str]
    hashtags: List[str]
    mentions: List[str]
    url_count: int


def clean_and_preprocess(text: str) -> PreprocessedText:
    raw = text or ""
    hashtags = [f"#{tag}" for tag in dict.fromkeys(HASHTAG_PATTERN.findall(raw))]
    mentions = [f"@{m}" for m in dict.fromkeys(MENTION_PATTERN.findall(raw))]

    urls = URL_PATTERN.findall(raw)
    url_count = len(urls)

    # Strip HTML tags and unescape entities
    soup = BeautifulSoup(raw, "html.parser")
    no_html = html.unescape(soup.get_text(separator=" "))

    # Remove URLs and collapse whitespace
    no_urls = URL_PATTERN.sub(" ", no_html)
    cleaned = WHITESPACE_PATTERN.sub(" ", no_urls).strip()

    # For transformer inference, keep natural punctuation; normalize hashtags slightly by removing '#'
    tokens = TOKENIZER.tokenize(cleaned.lower())
    filtered_tokens = [
        tok for tok in tokens
        if len(tok) > 2 and tok not in STOPWORDS and not tok.isdigit()
    ]

    return PreprocessedText(
        original_text=raw,
        cleaned_text=cleaned,
        tokens=tokens,
        filtered_tokens=filtered_tokens,
        hashtags=hashtags,
        mentions=mentions,
        url_count=url_count,
    )
