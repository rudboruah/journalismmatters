# Journalism Matters

Public website and editorial desk for documenting the civic impact of independent journalism.

## Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn-style UI, Framer Motion
- **API:** FastAPI (Python), SQLite, JWT auth
- **Workers:** Redis + RQ (optional; research falls back to an in-process thread)
- **App layout:** `app/frontend` · `app/api`

## Quick start

```bash
# From repo root
cp .env.example .env   # if needed
npm run install:all
npm run seed
npm run dev
```

Optional research worker (requires Redis on `REDIS_URL`, default `redis://127.0.0.1:6379/0`):

```bash
npm run dev:worker
```

- Public site: http://localhost:5173
- API: http://localhost:3000
- Editorial desk: http://localhost:5173/desk
- OpenAPI docs: http://localhost:3000/api/docs

### Desk logins (seeded from `.env`)

| Role         | Email                                  | Password              | Default access                          |
|--------------|----------------------------------------|-----------------------|-----------------------------------------|
| Admin        | `admin@journalismmatters.world`        | `ChangeMeAdmin!`      | All pages + **Admin** (users & access)  |
| Editor       | `editor@journalismmatters.world`       | `ChangeMeEditor!`     | Overview, Submissions, Stories          |
| Contributor  | `contributor@journalismmatters.world`  | `ChangeMeContributor!`| Overview, Submissions (notes only)      |

Master admin manages users and role→page access at `/desk/admin`.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | FastAPI + Vite together |
| `npm run dev:api` | FastAPI only (`:3000`) |
| `npm run dev:frontend` | Frontend only |
| `npm run dev:worker` | RQ research worker |
| `npm run seed` | Upsert desk users + access matrix |
| `npm run build` | Production frontend build |

## Routes

**Public:** `/` · `/stories` · `/stories/:slug` · `/why-it-matters` · `/sustaining` · `/about` · `/video` · `/map` · `/submit`

**Desk:** `/desk` · `/desk/submissions` · `/desk/stories` · `/desk/admin`

Design reference lives in `inspiration/` (HTML artifact + screenshots).

The former Express backend under `app/backend` is retired; see `app/backend/RETIRED.md`.
