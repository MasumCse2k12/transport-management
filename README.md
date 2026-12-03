# অয়ন ট্রান্সপোর্ট · Ayon Transport

A pickup and truck rental booking platform for **Ayon Transport** (Maliat Bazar, Narail).

- **Customers** see fares, book a pickup, track the booking and submit bKash payments from their phone (Bangla/English).
- **The owner** confirms bookings, assigns trucks and drivers, verifies payments, edits pricing and sees revenue from an admin panel.

| | |
|---|---|
| Frontend | React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · TanStack Query · React Router 7 |
| Backend | **Java 25** · Spring Boot 4.2 · Gradle 9 (Kotlin DSL) · Spring Security (JWT) · JPA/Hibernate 7 · Flyway |
| Data | PostgreSQL 17 · Redis 8 |

📐 **Architecture, DB design and system design:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
🚀 **CI/CD with Jenkins on the same server (secret file, ports, firewall, rollback):** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

## Configuration: `ayon_transport.env`

One file at the repo root configures everything: server IP, public URL, every port and bind address, DB, Redis,
JWT, admin login, business numbers, and frontend `VITE_*` build values. It is **git-ignored**.

| Consumer | How it reads the file |
|---|---|
| Docker Compose | `docker compose --env-file ayon_transport.env up -d --build` |
| Backend (local) | `set -a; . ../ayon_transport.env; set +a; ./gradlew bootRun` |
| Frontend (local) | automatic: `vite.config.ts` loads `../ayon_transport.env` |
| Frontend (Docker) | `VITE_*` → build args (baked into the bundle); `BACKEND_UPSTREAM` → nginx at runtime |
| Production (Jenkins) | uploaded as the **Secret file** credential `ayon-transport-env`; see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |

PostgreSQL and Redis are **your own installations** (no containers for them). Docker runs only the backend and frontend
on the host network, so they reach Postgres/Redis via `DB_HOST`/`REDIS_HOST` (`localhost`).
Bind addresses: `0.0.0.0` = reachable from outside networks; `127.0.0.1` = this machine only.

### Create the database and user (your installed PostgreSQL)
Edit the password in `deploy/sql/create_database.sql` to match `DB_PASSWORD`, then run:
```bash
psql -U postgres -f deploy/sql/create_database.sql
```

## Quick start (Docker)

```bash
docker compose --env-file ayon_transport.env up -d --build
```
- Website: `http://<SERVER_IP>:<FRONTEND_PORT>`
- Admin: `/admin`, using `ADMIN_PHONE` / `ADMIN_PASSWORD` from the env file
- API docs (when `SWAGGER_ENABLED=true`): `http://localhost:<BACKEND_PORT>/swagger-ui.html`

## Local development

```bash
sudo systemctl start postgresql redis-server                           # your installed DB + cache

cd backend && set -a && . ../ayon_transport.env && set +a
./gradlew bootRun                                                     # JDK 25; Flyway migrates the DB
./gradlew test

cd frontend && npm install && npm run dev                             # Node 20.19+/22+, http://localhost:5173
```

## Project layout

```
ayon-transport/
├── backend/            Spring Boot API (feature modules: booking, vehicle, driver, pricing, payment, ...)
│   └── src/main/resources/db/migration/   Flyway SQL (schema + seed)
├── frontend/           React SPA (public site + /admin), nginx template for production
├── deploy/             deploy.sh (server), envget.sh, sql/create_database.sql
├── docs/               ARCHITECTURE.md, DEPLOYMENT.md
├── ayon_transport.env  all runtime config (git-ignored) · ayon_transport.env.example = template
├── docker-compose.yml  backend + frontend (local)  ·  docker-compose.prod.yml  Jenkins deploys
└── Jenkinsfile
```
