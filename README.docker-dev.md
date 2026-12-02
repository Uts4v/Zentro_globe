# Zentro Docker Dev Runbook

Run Zentro in any environment with Docker. Pick the workflow that matches your role.

## Prerequisites

- Docker Desktop / Docker Engine + Docker Compose v2 (`docker compose version`)
- Git
- For host-side frontend/backend commands: Node 22+ and/or Python 3.13+ as needed

## Files

| File | Purpose |
|---|---|
| `docker-compose.yml` | Production-like stack (prod Dockerfile targets) |
| `docker-compose.dev.yml` | Dev stack with profiles and bind mounts |
| `Dockerfile.frontend` | Frontend image: `dev` (Vite HMR) and `prod` (Nitro) targets |
| `Dockerfile.backend` | Backend image: `dev` (runserver reload) and `prod` (Daphne) targets |
| `.env.example` | Frontend env template |
| `backend/.env.example` | Backend env template |

## 1) Frontend developer (backend in Docker)

Use this when you work on frontend and want API/DB/Redis ready.

```bash
# from repo root
docker compose -f docker-compose.dev.yml --profile backend up --build
```

In a new terminal:

```bash
cp .env.example .env    # optional; defaults are fine for local backend
npm install
npm run dev:frontend
```

Open:
- Frontend: http://localhost:8080
- Backend API: http://localhost:8000/api
- Django admin: http://localhost:8000/admin/

Stop Docker services:

```bash
docker compose -f docker-compose.dev.yml --profile backend down
```

## 2) Backend developer (frontend in Docker)

Use this when you work on Django and want the Vite UI in a container.

Start backend on host first:

```bash
# option A: project script
npm run dev:backend

# option B: manual
cd backend
python -m venv .venv && source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env  # if needed
python manage.py migrate
python manage.py runserver 0.0.0.0:8000
```

In a new terminal, start frontend container:

```bash
docker compose -f docker-compose.dev.yml --profile frontend-host up --build
```

Open: http://localhost:8080

Stop frontend container:

```bash
docker compose -f docker-compose.dev.yml --profile frontend-host down
```

Notes:
- Frontend container calls host backend via `http://host.docker.internal:8000/api`.
- `docker-compose.dev.yml` includes Linux `host.docker.internal:host-gateway` mapping.

## 3) Full dev stack (everything in Docker)

Use this for a clean, reproducible environment.

```bash
docker compose -f docker-compose.dev.yml --profile full up --build
```

Open:
- Frontend: http://localhost:8080
- Backend: http://localhost:8000/api

Stop:

```bash
docker compose -f docker-compose.dev.yml down
```

Remove dev DB/media volumes:

```bash
docker compose -f docker-compose.dev.yml down -v
```

## Useful commands

```bash
# create Django admin user in backend container
docker compose -f docker-compose.dev.yml --profile backend exec backend python manage.py createsuperuser

# run migrations manually (dev backend auto-migrates on start)
docker compose -f docker-compose.dev.yml --profile backend exec backend python manage.py migrate

# view logs
docker compose -f docker-compose.dev.yml --profile full logs -f backend
docker compose -f docker-compose.dev.yml --profile full logs -f frontend

# rebuild one service
docker compose -f docker-compose.dev.yml --profile full up --build backend
```

## Environment variables

Frontend (`.env.example`):
- `VITE_DJANGO_API_BASE_URL` - browser API base, must include `/api`
- `VITE_WS_URL` - WebSocket base for preparation/KDS screen
- `VITE_GOOGLE_CLIENT_ID` - optional Google OAuth client ID
- `DJANGO_API_BASE_URL` - optional SSR override inside container

Backend (`backend/.env.example`):
- `DATABASE_URL`, `REDIS_URL`
- `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`
- `GOOGLE_OAUTH_CLIENT_IDS`, `VAPID_*`, `GROQ_API_KEY`, `GEMINI_API_KEY`

Pass secrets/API keys through shell env or an env file; do not commit secrets.

## Troubleshooting

- **Port already in use**: set `DEV_FRONTEND_PORT`, `DEV_BACKEND_PORT`, `DEV_DB_PORT`, or `DEV_REDIS_PORT`.
- **Frontend cannot reach backend**: check backend on `http://localhost:8000/healthz/`; confirm `VITE_DJANGO_API_BASE_URL`.
- **Backend dev + frontend container**: ensure backend listens on `0.0.0.0:8000` or `127.0.0.1:8000` is reachable from Docker via host mapping; use `runserver 0.0.0.0:8000`.
- **CORS/CSRF errors**: dev compose sets localhost 8080 origins; if using custom ports/domains, update backend env vars.
- **Stale deps after lockfile change**: rebuild with `--build` and, if needed, remove `frontend_node_modules_dev` volume.
- **Reset dev DB**: `docker compose -f docker-compose.dev.yml down -v`.
