# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Повернення (Povernennya)** — a web system for tracking missing Ukrainian Armed Forces personnel and communicating with their families. Two independent UIs share one SPA: an officer cabinet and a family portal.

## Running the Project

### Full stack via Docker Compose (recommended)
```bash
cd back
cp .env.example .env   # set JWT_SECRET (min 32 chars, must not be the default)
docker compose up --build
```
- API: http://localhost:8001 / Swagger UI: http://localhost:8001/docs
- Frontend: http://localhost:3000
- PostgreSQL: localhost:5432

Alembic migrations (`alembic upgrade head`) run **automatically** on every backend startup via the FastAPI lifespan event.

### Backend without Docker
```bash
cd back
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill DATABASE_URL and JWT_SECRET
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### Frontend without Docker
```bash
cd front
cp .env.example .env   # VITE_API_URL=http://localhost:8001
npm install
npm run dev            # http://localhost:3000
```

### Frontend build
```bash
cd front
npm run build          # output in dist/
```

## Alembic Migrations
```bash
cd back
alembic upgrade head          # apply all
alembic revision --autogenerate -m "description"  # create new
alembic downgrade -1          # roll back one
```

Migration files in `back/alembic/versions/`:
- `0001` — all tables + `case_status_enum` ENUM type
- `0002` — PostgreSQL sequences for per-year case numbering (`case_seq_YYYY`)
- `0003` — seed data (1 unit, 2 officers, 1 demo case with history and family member)
- `0004` — 2FA additions
- `0005` — more seed data

## Architecture

### Three User Roles

| Role | Access |
|------|--------|
| `unit_officer` | Only their own unit's cases |
| `search_officer` | All cases, units, users management |
| `family_member` | Read-only: own case status + public history only |

**Critical design decision:** `FamilyMember` is a **separate entity** from `User`. The `users` table contains only officers. Family members authenticate via `/family/login` and receive a distinct JWT.

### JWT Token Separation

All three token types are distinguished by the `sub` prefix:
- Officer access token: `sub = user:<uuid>` (15 min TTL)
- Officer refresh token: `sub = refresh:<uuid>` (7 days TTL)
- Family token: `sub = family:<uuid>` (1 hour TTL, no refresh)

The `get_current_user` and `get_current_family` dependencies check the prefix — a family token is rejected on officer endpoints and vice versa.

### Case Number Generation

Atomic PostgreSQL sequence per year: `case_seq_{year}` → format `ZB-YYYY-NNNNN`. No application-level locking needed.

### Case Status State Machine

```
missing → searching → prisoner → returned → closed
missing → found_alive → returned → closed
missing/searching/prisoner → confirmed_dead → closed
```

`ALLOWED_TRANSITIONS` dict lives in `back/app/modules/cases/service.py`. Invalid transitions return HTTP 422.

### Email Notifications

`PATCH /cases/{id}/status` triggers email to all `FamilyMember` rows where `notify_email=True` and `case_id` matches. Sent via `BackgroundTasks` — email errors never block the status change response. Disabled when `SMTP_HOST` is empty.

### Frontend State & API

- Two Axios clients in `front/src/api/client.ts`: `apiClient` (officers) and `familyClient` (family portal)
- Officer client has an interceptor that auto-refreshes tokens on 401, queuing parallel requests during refresh
- Two Zustand stores with `persist` (localStorage): `authStore` (officers) and `familyStore` (family)
- Dashboard filters (`status`, `search`, `page`) are synced to URL query params

### Backend Module Layout

```
back/app/
├── core/
│   ├── config.py        # Pydantic Settings; JWT_SECRET validated at startup
│   ├── database.py      # Async SQLAlchemy engine + session factory
│   ├── dependencies.py  # get_current_user, require_role, get_current_family
│   ├── security.py      # JWT encode/decode, bcrypt helpers
│   └── rate_limit.py    # slowapi limiter (10 req/min on login endpoints, 200/min global)
└── modules/
    ├── auth/            # POST /auth/login, /auth/refresh, GET /auth/me
    ├── units/           # GET/POST /units/ (search_officer only)
    ├── users/           # GET/POST /users/, PATCH /users/{id} (search_officer only)
    ├── cases/           # Full CRUD + PATCH status + POST family-members
    ├── family/          # POST /family/login, GET /family/my-case + /status-history
    ├── notifications/   # SMTP email service
    └── admin/           # Admin router
```

## Seed Credentials

| Email | Password | Role |
|-------|----------|------|
| `admin@zsu.test` | `Admin1234!` | `search_officer` |
| `officer@zsu.test` | `Officer1234!` | `unit_officer` |
| `family@test.com` | `Family1234!` | Family portal |
