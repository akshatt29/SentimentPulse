# SentimentPulse – System Architecture & Database Design

## 1. High-Level System Architecture

```mermaid
flowchart LR
    U["User Browser (React + Tailwind + Recharts + Socket.IO)"] -->|HTTPS / REST + JWT| API["Node.js + Express API Gateway"]
    U <-->|WebSocket / Socket.IO| API
    API -->|Mongoose ODM + Aggregations| DB[("MongoDB")]
    API -->|Optional Queue / BullMQ| REDIS[("Redis")]
    API -->|REST JSON / HTTP| NLP["Python FastAPI NLP Microservice"]
    NLP -->|Inference| HF["Hugging Face Transformers + spaCy + NLTK"]
    API -->|Official APIs| EXT["X API v2 / Meta Graph API / YouTube Data API"]
    API -->|CSV Upload & Demo Datasets| DATA["Multer + Preloaded Datasets"]
```

## 2. Service Boundaries

1. **Frontend (`frontend/`)**:
   - Single-Page Application built with React.js (Vite), JavaScript, Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React, and Context API.
   - Manages auth state, theme state (dark/light), toast notifications, and live Socket.IO subscriptions per active project.
   - Never stores third-party social API credentials or secrets.

2. **Backend (`backend/`)**:
   - Express.js REST API + Socket.IO server.
   - Handles authentication (`bcrypt` + `JWT`), RBAC (`user`, `admin`), and strict project ownership checks.
   - Coordinates official social media collectors (`X`, `Meta`, `YouTube`), `Multer` CSV ingestion, manual entry, and demo datasets.
   - Deduplicates incoming posts (`contentHash` and `externalId` indexes per project) and dispatches NLP analysis jobs via BullMQ + Redis (with a clean in-process queue fallback when Redis is disabled or unavailable).
   - Executes MongoDB aggregation pipelines for real-time KPIs, trends, keywords, aspect sentiments, emotions, and brand/product comparisons.
   - Generates CSV and PDF reports and evaluates alert rules (negative sentiment threshold, trending keyword, collection failure, report availability).

3. **NLP Microservice (`nlp-service/`)**:
   - Independent FastAPI service exposing `/health`, `/api/v1/analyze`, and `/api/v1/analyze/batch`.
   - Pipeline: clean/normalize text -> strip URLs/HTML -> tokenize & preprocess -> detect language -> sentiment classification (Positive, Negative, Neutral, Mixed) with real model probabilities -> emotion classification (Joy, Anger, Sadness, Fear, Surprise, Disgust) -> keyword/phrase/hashtag extraction -> aspect-based sentiment analysis -> spam/suspicious text detection.
   - Model registry abstraction allows swapping or fine-tuning Hugging Face models via environment configuration.
