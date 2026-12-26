# HuntBoard

A job application tracker for managing the entire job-search pipeline, from shortlisting a company to interviews and offers. HuntBoard separates the web dashboard from the API so both can be deployed independently.

## Features

- Daily application goal, submission counts, and date-based reports.
- Add, edit, delete, filter, and search job records by company, role, location, CTC, stage, and submission status.
- Duplicate detection using normalized company/role and canonical application URLs.
- Profile preferences, CSV export, and revision checks to avoid overwriting concurrent changes.
- Password-protected single-owner workspace, PostgreSQL persistence, and an optional MCP interface for programmatic reporting and logging.

HuntBoard tracks application outcomes; it does not submit job applications.

## Stack

| Layer    | Technology                              |
| -------- | --------------------------------------- |
| Frontend | Vite, JavaScript, HTML, CSS             |
| Backend  | Node.js, Express, REST API              |
| Database | PostgreSQL (production), SQLite (local) |
| Hosting  | Vercel (frontend), Render (backend)     |

## Project layout

```text
HuntBoard/
├── frontend/
│   ├── public/app.js
│   ├── src/
│   │   ├── main.js
│   │   └── style.css
│   ├── index.html
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── backend/
│   ├── src/
│   │   ├── app.js
│   │   ├── auth.js
│   │   ├── board.js
│   │   ├── database.js
│   │   └── server.js
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── render.yaml
└── README.md
```

## Run locally

Install Node.js 24 (minimum 22.13), then start the API:

```bash
cd backend
npm ci
cp .env.example .env
```

Set `OWNER_PASSWORD` to a strong password of at least 12 characters. Generate `SESSION_SECRET` using `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and copy the result into your local `.env`. Do not commit `.env`.

```bash
npm run dev
```

In a second terminal, start the frontend:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and sign in with the owner password. The backend starts at http://localhost:8080 and creates a local SQLite database unless `DATABASE_URL` is configured.

### Production deployment

#### Render (backend)

Create a Web Service from this repository, or import the supplied `render.yaml` blueprint. Use these settings:

| Setting        | Value         |
| -------------- | ------------- |
| Root directory | `backend`     |
| Runtime        | Node          |
| Build command  | `npm ci`      |
| Start command  | `npm start`   |
| Health check   | `/api/health` |

Add these environment variables in Render's dashboard:

- `OWNER_PASSWORD`: a private password of at least 12 characters
- `SESSION_SECRET`: a random secret of at least 32 characters (the Blueprint can generate it)
- `DATABASE_URL`: PostgreSQL connection string from your database provider; use SSL if your provider requires it
- `FRONTEND_ORIGIN`: exact Vercel frontend origin, e.g. `https://your-huntboard.vercel.app` (no trailing slash). Update it after the frontend URL is known.
- `NODE_ENV`: `production`
- Optional `MCP_API_KEY`: private server-to-server key of at least 32 characters

The server listens on Render's injected `PORT` and initializes tables on startup. In production, supply PostgreSQL for durable storage, or explicitly configure `DB_PATH` on a mounted persistent disk. Render's default filesystem is ephemeral; do not keep important application history on a free service's local SQLite filesystem. Database plan and retention limits depend on the provider.

#### Vercel (frontend)

Import the same repository as a separate Vercel project:

| Setting              | Value                                        |
| -------------------- | -------------------------------------------- |
| Root directory       | `frontend`                                   |
| Framework            | Vite                                         |
| Build command        | `npm run build`                              |
| Output directory     | `dist`                                       |
| Environment variable | `VITE_API_URL=https://your-api.onrender.com` |

Deploy, copy the Vercel URL into Render's `FRONTEND_ORIGIN`, and restart/redeploy the API. Only the public API URL belongs in frontend environment variables.

## API

| Method | Route         | Purpose                                              |
| ------ | ------------- | ---------------------------------------------------- |
| GET    | `/api/health` | Health check                                         |
| POST   | `/api/login`  | Exchange owner password for an expiring bearer token |
| GET    | `/api/board`  | Retrieve profile and job records                     |
| POST   | `/api/board`  | Save a job, edit profile, or delete a job            |
| POST   | `/mcp`        | Authenticated JSON-RPC tool calls                    |

All board and MCP operations require authentication. Existing records carry revision numbers; stale edits are rejected. The API allows browser requests only from configured frontend origins.

## Tests

```bash
cd backend && npm ci && npm test
cd ../frontend && npm ci && npm run build
```

The API integration suite covers authentication, CORS, CRUD, profile editing, revision conflicts, duplicate detection and confirmed-submission counting with an in-memory SQLite database.

Production starts with an empty database. Do not put real job records, passwords or other personal data in the repository. No production deployment or data migration is performed by the test suite.
