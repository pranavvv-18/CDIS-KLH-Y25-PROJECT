# Backend

FastAPI and PostgreSQL 17 for the Aparna Grievance Management System, an **academic prototype**. All people and records are fictional.

## Start it

Needs Docker Desktop. Run these in this folder, `backend`.

```powershell
Copy-Item .env.example .env
```

Open `.env` and change `POSTGRES_PASSWORD` and `JWT_SECRET`. Then:

```powershell
docker compose up -d --build
```

```powershell
docker compose run --rm api python -m scripts.seed
```

| Address | What |
|---|---|
| <http://localhost:8000/docs> | Swagger. Off in production |
| <http://localhost:8000/health> | Whether the API and database are working |
| `localhost:5433` | PostgreSQL, from this computer only |

Then start the frontend: `npm run dev` in `../frontend`.

Every demo account has the password `demo1234`:

| Role | Email |
|---|---|
| Employee | `kiran.bhaskar@ael-demo.example` |
| Handler | `vivek.raghunath@ael-demo.example` |
| Administrator | `meera.nandakumar@ael-demo.example` |

## Everyday commands

| Command | What it does |
|---|---|
| `docker compose logs -f api` | Follow the log. Password links appear here |
| `docker compose down` | Stop. The data stays in the `pgdata` volume and `uploads/` |
| `docker compose run --rm api python -m scripts.seed` | Add the demo data. Does nothing if there is data already |
| `docker compose run --rm api python -m scripts.seed --reset` | **Delete everything**, then add the demo data |
| `docker compose run --rm migrate` | Apply new migrations. `up` also does this |
| `docker compose --profile test run --rm --build tests` | Run all tests against a separate throwaway database |

Starting the containers applies migrations but never deletes data or adds demo data. The seed command works only when `APP_ENV=development`.

## Without Docker for the API

Needs Python 3.12 or newer. PostgreSQL can still come from Docker: `docker compose up -d db`.

```powershell
python -m venv .venv
```

```powershell
.venv\Scripts\python -m pip install -e ".[dev]"
```

```powershell
.venv\Scripts\python -m alembic upgrade head
```

```powershell
.venv\Scripts\python -m uvicorn app.main:app --reload
```

`DATABASE_URL` in `.env` must hold the same password as `POSTGRES_PASSWORD`. After changing a model, create a migration with `alembic revision --autogenerate -m "what changed"` and read it before applying it.

## Structure

```mermaid
flowchart LR
    B["React frontend"] -->|"JSON, access token"| M["Middleware<br/>size limit, headers, log"]
    M --> E["api/<br/>endpoints"]
    E --> P["core/permissions<br/>who is calling"]
    E --> S["services/<br/>one transaction each"]
    S --> W["workflows/<br/>who can do what, when"]
    S --> R["repositories/<br/>visibility in SQL"]
    S --> F["storage/<br/>file contents"]
    R --> D[("PostgreSQL 17")]
    W --> D
    F --> U[["uploads/"]]
```

| Folder | Contents |
|---|---|
| `app/core` | Settings, passwords and tokens, permissions, errors, logging, rate limits |
| `app/db` | Tables and the database connection |
| `app/schemas` | What each request and response contains |
| `app/api` | Endpoints. They read the request and call a service |
| `app/services` | What each request does, in one transaction |
| `app/repositories` | Queries, including who can see what |
| `app/workflows` | The grievance lifecycle. The only code that changes a status |
| `app/storage` | Saving and checking files |
| `alembic` | Migrations |
| `scripts` | Demo data and the parallel test runner |

Endpoints are listed in [docs/API_CONTRACT.md](../docs/API_CONTRACT.md), roles and status changes in [docs/PERMISSIONS.md](../docs/PERMISSIONS.md), and tables in [docs/DATABASE.md](../docs/DATABASE.md).

## Security

| Topic | What is done |
|---|---|
| Passwords | Argon2id hashes. Never logged |
| Access token | JWT, 15 minutes. Holds a user and session ID, not a role. Both are checked in the database on every request |
| Refresh token | HttpOnly, Secure, SameSite=Strict cookie, replaced on each use. Only a hash is stored. Using an old one ends the session |
| Password links | Random, stored as a hash, used once, 30 minutes. Never in a response |
| Visibility | Someone else's grievance answers 404, the same as one that does not exist |
| Confidential names | Left out by the SQL query, so they never reach the code that builds a handler's response |
| Files | Type decided by content, 5 files of 5 MB, random stored names. Downloads need a two-minute signed address and access is checked again |
| Guessing passwords | 8 attempts per account and address in 5 minutes |
| CORS | Only the origins in `CORS_ORIGINS`. `*` is refused |
| Production | Refuses to start with the example secret or with links written to the log. `/docs` is off |

## Tests

They need PostgreSQL and never touch the development database: the test setup refuses any database whose name does not end in `_test`.

The Docker command above is the simplest way. For faster runs with a local Python:

```powershell
docker compose --profile test up -d db-test
```

```powershell
.venv\Scripts\python -m pytest
```

`scripts/test.sh` (Git Bash) runs the same tests in four parts at once.

## Not included

- **Email is not sent.** In development, password links are written to the server log. In production nothing sends them until an email service is added in [`app/services/email.py`](app/services/email.py).
- **Rate limits are kept in memory**, so they reset on restart and would not be shared by several API processes.
- **No virus scan** of uploaded files.
- **Nothing runs on AWS yet.** The API only needs `DATABASE_URL` to use RDS, and logs JSON lines that CloudWatch can read. S3 needs a second version of the class in [`app/storage/base.py`](app/storage/base.py).
