# SentimentPulse – Real-Time Social Media Sentiment Analysis & Intelligence Platform

A full-stack MERN + Python FastAPI NLP microservice application for collecting public social media conversations and customer reviews, running transformer-based sentiment, emotion, keyword, spam, and aspect-based sentiment analysis, and surfacing insights on real-time dashboards.

---

## Key Capabilities

- **Authentication & RBAC:** Registration, login, `bcryptjs` password hashing, JWT protection, profile & password management, and `user` / `admin` role-based access control.
- **Project Management:** Create, edit, search, pause, and cascade-delete projects with keywords, hashtags, brands, products, collection intervals, alert thresholds, and audit history.
- **Data Acquisition:** Official **X API v2**, **Meta Graph API**, and **YouTube Data API v3** connectors (with retry/rate-limit handling), **Multer** CSV upload & row validation, manual entry, and realistic preloaded demonstration datasets (`datasets/iphone17_sentiment_sample.csv`). Includes SHA-256 + external ID deduplication.
- **Python FastAPI NLP Microservice:**
  - HTML/URL cleaning (BeautifulSoup4) & NLTK/spaCy tokenization
  - Language detection (`en`, extensible `hi` & `mr`)
  - Hugging Face transformer sentiment classification (`Positive`, `Negative`, `Neutral`, `Mixed`) with real model probabilities
  - 6-emotion classification (`joy`, `anger`, `sadness`, `fear`, `surprise`, `disgust`)
  - Keyword, multi-word phrase, and trending hashtag extraction
  - Clause-level Aspect-Based Sentiment Analysis (ABSA)
  - Heuristic spam & promotional pattern detection
- **Real-Time Analytics & Alerts:** MongoDB aggregation pipelines for KPIs, time-series trends + linear forecasting, platform/brand/product/aspect comparisons, `Socket.IO` live updates (plus clearly labelled Demo Mode), and automatic negative-spike/trending-keyword/error alerts.
- **Reports & Admin Console:** Export CSV and executive PDF reports (`pdfkit`), export charts as PNG, and monitor platform users, projects, API usage, NLP health, and system error logs from the Admin Console.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, JavaScript, Vite, Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React, Socket.IO Client, Context API |
| **Backend** | Node.js, Express.js, MongoDB, Mongoose, JWT, `bcryptjs`, Socket.IO, Multer, `csv-parse`, PDFKit, BullMQ, `ioredis`, Winston |
| **NLP Service** | Python, FastAPI, Uvicorn, Hugging Face Transformers, PyTorch, spaCy, NLTK, `langdetect`, BeautifulSoup4 |
| **Testing** | Jest, Supertest, `mongodb-memory-server`, Pytest, FastAPI `TestClient` |

---

## Project Structure

```text
SentimentPulse/
├── backend/                 # Express REST API, Mongoose models, collectors, queue, reports, Socket.IO
├── nlp-service/             # Python FastAPI transformer NLP microservice
├── frontend/                # 15-page React + Tailwind + Recharts SaaS SPA
├── datasets/                # Sample CSV demonstration dataset
├── docs/                    # Architecture, API Reference, and Deployment docs
└── docker-compose.yml       # Full multi-container orchestration
```

---

## Quick Start (Local Development)

1. **Backend:**
   ```powershell
   cd backend
   Copy-Item .env.example .env
   npm install
   npm run seed   # Optional: seeds admin@sentimentpulse.io / analyst@sentimentpulse.io
   npm run dev
   ```
2. **Python NLP Service:**
   ```powershell
   cd nlp-service
   Copy-Item .env.example .env
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe scripts\download_models.py
   .\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
   ```
3. **Frontend:**
   ```powershell
   cd frontend
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

---

## Testing Instructions

- **Backend Unit & Integration Tests** (uses isolated in-memory MongoDB via `mongodb-memory-server`):
  ```powershell
  cd backend
  npm test
  ```
- **Python NLP Microservice Tests:**
  ```powershell
  cd nlp-service
  .\.venv\Scripts\python.exe -m pytest -v
  ```
- **Frontend Production Build Verification:**
  ```powershell
  cd frontend
  npm run build
  ```

---

## Documentation

- [Architecture Documentation](docs/ARCHITECTURE.md)
- [REST API & Socket.IO Reference](docs/API_REFERENCE.md)
- [Local Setup & Deployment Guide](docs/DEPLOYMENT.md)
- [Sample CSV Dataset](datasets/iphone17_sentiment_sample.csv)
