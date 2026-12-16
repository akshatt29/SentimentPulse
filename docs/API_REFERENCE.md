# SentimentPulse REST API & Socket.IO Reference

Base URL: `http://localhost:5000/api`

All protected routes require header:
`Authorization: Bearer <JWT_TOKEN>`

Standard Response Shape:
```json
{
  "success": true,
  "message": "Optional message",
  "data": {}
}
```

---

## 1. Health
- `GET /api/health` — Returns backend, MongoDB status, and optional `?checkNlp=true` probe.

## 2. Authentication & Profile (`/api/auth`)
- `POST /api/auth/register` — Body: `{ name, email, password, organization? }` (always creates `role: "user"`).
- `POST /api/auth/login` — Body: `{ email, password }` → `{ user, token }`.
- `GET /api/auth/me` *(Protected)* — Returns current user profile.
- `PUT /api/auth/profile` *(Protected)* — Body: `{ name?, organization?, bio?, avatarUrl? }`.
- `PUT /api/auth/password` *(Protected)* — Body: `{ currentPassword, newPassword }`.
- `POST /api/auth/logout` *(Protected)* — Logs session sign-out.

## 3. Project Management (`/api/projects`)
- `POST /api/projects` *(Protected)* — Body: `{ name, description?, keywords?, hashtags?, brands?, products?, sources?, collectionIntervalMinutes?, alertConfig?, isDemoMode? }`.
- `GET /api/projects` *(Protected)* — Query: `page`, `limit`, `status`, `search`. Returns projects with post/sentiment counts.
- `GET /api/projects/:id` *(Owner/Admin)* — Returns project details, stats, and audit history.
- `PUT /api/projects/:id` *(Owner/Admin)* — Updates configuration and appends to `history`.
- `DELETE /api/projects/:id` *(Owner/Admin)* — Cascade-deletes project, posts, sentiments, alerts, and reports.

## 4. Data Acquisition & Posts (`/api/data`, `/api/posts`)
- `GET /api/data/datasets` *(Protected)* — Lists preloaded demonstration CSV datasets.
- `POST /api/data/collect` *(Owner/Admin)* — Body: `{ projectId, sources?: ['x'|'meta'|'youtube'|'demo'], datasetId?, limit? }`.
- `POST /api/data/upload-csv` *(Owner/Admin, multipart/form-data)* — Fields: `file` (`.csv`), `projectId`, `brand?`, `product?`, `isDemo?`.
- `POST /api/data/manual` *(Owner/Admin)* — Body: `{ projectId, entries: [{ text, brand?, product?, authorHandle?, publishedAt? }] }`.
- `GET /api/posts/:projectId` *(Owner/Admin)* — Query: `page`, `limit`, `source`, `sentiment`, `brand`, `status`, `spamOnly`, `startDate`, `endDate`, `search`.

## 5. NLP Sentiment Analysis (`/api/sentiment`)
- `POST /api/sentiment/analyze` *(Protected)*
  - Ad-hoc text mode: `{ text, languageHint?, targetAspects? }` → proxies to Python FastAPI `/api/v1/analyze`.
  - Project pending batch mode: `{ projectId }` → analyzes pending/failed posts for the project.

## 6. Analytics (`/api/analytics`)
All query filters supported: `startDate`, `endDate`, `source` (or `platform`), `sentiment`, `brand`, `product`, `keyword`, `excludeSpam=true`.
- `GET /api/analytics/:projectId` — KPIs, sentiment distribution, emotion breakdown, platform comparison, brand & product comparisons, aspect-based breakdown, and languages.
- `GET /api/analytics/trends/:projectId` — Query: `granularity=day|hour`. Returns time-series counts, net sentiment score, and 3-period linear forecast.
- `GET /api/analytics/keywords/:projectId` — Query: `limit`. Returns top keywords with sentiment breakdown, phrases, and trending hashtags.

## 7. Notifications & Alerts (`/api/alerts`)
- `GET /api/alerts` *(Protected)* — Query: `projectId`, `isRead`, `type`, `page`, `limit`. Returns `{ alerts, unreadCount, pagination }`.
- `POST /api/alerts` *(Owner/Admin)* — Body: `{ projectId, type, severity?, title, message, metadata? }`.
- `PATCH /api/alerts/read-all` *(Protected)* — Marks all user alerts as read.
- `PATCH /api/alerts/:id/read` *(Protected)* — Marks single alert read.
- `DELETE /api/alerts/:id` *(Protected)* — Deletes alert.

## 8. Reports & Export (`/api/reports`)
- `GET /api/reports/:projectId` *(Owner/Admin)* — Lists generated reports for the project.
- `POST /api/reports/:projectId` *(Owner/Admin)* — Body: `{ format: 'pdf'|'csv', title?, startDate?, endDate?, sources?, brands?, sentiment? }`.
- `GET /api/reports/download/:reportId` *(Owner/Admin)* — Streams PDF or CSV file download.
- `DELETE /api/reports/file/:reportId` *(Owner/Admin)* — Deletes report record and file.

## 9. Admin Console (`/api/admin`, Role: `admin`)
- `GET /api/admin/overview` — Platform totals, API usage by category, and Python NLP health check.
- `GET /api/admin/users` — Paginated users with project counts.
- `PATCH /api/admin/users/:id` — Body: `{ isActive?, role? }`.
- `GET /api/admin/projects` — All platform projects and collection statuses.
- `GET /api/admin/logs` — Query: `level`, `category`, `page`, `limit`.
- `GET /api/admin/datasets` — Preloaded dataset catalog.

---

## Python NLP Microservice Endpoints (`http://localhost:8000`)
- `GET /health` — Service & loaded model status.
- `POST /api/v1/analyze` — Single text full NLP pipeline.
- `POST /api/v1/analyze/batch` — Batch text analysis (up to 100 items).

---

## Socket.IO Events (`http://localhost:5000`)
Connect with `auth: { token: "<JWT>" }`.
- Client emits: `project:join` `{ projectId }`, `project:leave` `{ projectId }`, `demo:stream:start` `{ projectId, intervalMs }`, `demo:stream:stop` `{ projectId }`.
- Server emits: `post:analyzed`, `analytics:updated`, `collection:status`, `alert:new`, `demo:stream:status`.
