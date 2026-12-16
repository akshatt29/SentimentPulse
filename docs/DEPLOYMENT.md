# SentimentPulse – Local Setup & Deployment Guide

## 1. Prerequisites
- **Node.js** `>= 20` (tested on `v22.14.0`)
- **Python** `>= 3.11` (tested on `3.13.2`)
- **MongoDB** `>= 7.0` (local `mongod` or MongoDB Atlas URI)
- **Redis** `>= 7.0` *(optional; set `REDIS_ENABLED=true` in `backend/.env` for BullMQ workers, or leave `false` to use the built-in in-process async queue)*

---

## 2. Official Social Media API Credentials (Optional)
SentimentPulse works out of the box using **CSV dataset uploads**, **manual text entry**, and the **preloaded demonstration dataset** (`datasets/iphone17_sentiment_sample.csv`).

To enable live external collection, configure the following in `backend/.env`:
- **X API v2:** Set `X_BEARER_TOKEN` (from X Developer Portal, Recent Search `/2/tweets/search/recent` permission).
- **Meta Graph API:** Set `META_ACCESS_TOKEN` and `META_IG_BUSINESS_ACCOUNT_ID` (requires `instagram_basic` / `pages_read_engagement` permissions).
- **YouTube Data API v3:** Set `YOUTUBE_API_KEY` (Google Cloud Console, YouTube Data API v3 enabled).

---

## 3. Local Development Installation

### Step 1: Backend (`backend/`)
```powershell
cd backend
Copy-Item .env.example .env
# Edit .env and set MONGO_URI and a strong JWT_SECRET
npm install
npm run seed   # Optional: creates demo admin & analyst accounts + iPhone 17 project
npm run dev
```

### Step 2: Python NLP Microservice (`nlp-service/`)
```powershell
cd ..\nlp-service
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Pre-download NLTK, spaCy, and Hugging Face models (recommended once before starting)
.\.venv\Scripts\python.exe scripts\download_models.py

# Start FastAPI server
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Step 3: Frontend (`frontend/`)
```powershell
cd ..\frontend
Copy-Item .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## 4. Docker Compose Production Deployment
To run MongoDB, Redis, FastAPI NLP, Express Backend, and Nginx-served React Frontend together:

```powershell
# Set a strong JWT_SECRET in your shell or root .env
docker compose up --build -d
```
- Frontend UI: `http://localhost:3000`
- Backend API: `http://localhost:5000/api/health`
- NLP Service: `http://localhost:8000/health`

---

## 5. Cloud Deployment Recommendations
- **Frontend:** Vercel or Netlify (`npm run build` -> `dist/`), setting `VITE_API_BASE_URL` and `VITE_SOCKET_URL` to your deployed backend URL.
- **Backend:** Render, Railway, or AWS ECS/EC2 with MongoDB Atlas (`MONGO_URI`) and Upstash/Managed Redis (`REDIS_ENABLED=true`, `REDIS_URL`).
- **Python NLP Service:** GPU or high-RAM container (Render, Fly.io, AWS ECS, or Hugging Face Inference Endpoints) running `uvicorn app.main:app --host 0.0.0.0 --port 8000`.
