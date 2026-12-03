# Deployment: Jenkins on the same server

Jenkins, the app containers, PostgreSQL and Redis all run on **one server** (e.g. `107.167.94.230`).
There is no image registry and no SSH: Jenkins builds the Docker images into the server's local Docker and starts them.

```mermaid
flowchart LR
  GH[GitHub repo] -- clone (Pipeline from SCM) --> J
  subgraph Server["Server 107.167.94.230"]
    J[Jenkins] -- 1. test + build images --> D[(local Docker<br/>ayon-backend / ayon-frontend)]
    J -- 2. install .env + compose<br/>into /opt/ayon-transport --> A[deploy.sh]
    A -- 3. up -d, firewall,<br/>health check / rollback --> C[backend :9082<br/>frontend :9080]
    C -. localhost .-> PG[(PostgreSQL)]
    C -. localhost .-> RD[(Redis)]
  end
```

| File | Role |
|---|---|
| `Jenkinsfile` | Checkout → Backend tests → Build images (parallel) → Deploy |
| `docker-compose.prod.yml` | Backend + frontend only (host network, local images `ayon-backend:<tag>` / `ayon-frontend:<tag>`) |
| `deploy/deploy.sh` | Start the new images → firewall → health check → **auto-rollback** → clean old images |
| `deploy/envget.sh` | Reads one value from the env file (used by the pipeline) |
| `ayon_transport.env.example` | Template of the env file you upload to Jenkins |

---

## 1. Credentials

Jenkins needs exactly **one** credential for the app, plus the Git credential you already use for *Pipeline script from SCM*.

| Credential ID | Kind | Contents |
|---|---|---|
| **`ayon-transport-env`** | **Secret file** | Your `ayon_transport.env` (DB, Redis, JWT, admin, ports, CORS, OTP, `VITE_*`) |
| *(your Git credential)* | as configured in the job | Lets Jenkins clone the repository. Nothing to change |

Add the secret file under *Manage Jenkins → Credentials → System → Global credentials → Add Credentials*:
Kind **Secret file** → File: `ayon_transport.env` → ID: `ayon-transport-env`.
To change a setting later, edit your local file and use **Update** on the same credential to upload it again.

The pipeline checks that these keys are present:
`DB_HOST DB_PORT DB_NAME DB_USER DB_PASSWORD REDIS_HOST REDIS_PORT JWT_SECRET ADMIN_PASSWORD FRONTEND_PORT BACKEND_PORT`.
It also checks that `JWT_SECRET` has at least 32 characters. The file's contents are never printed to the build log.

**Pipeline parameters:**

| Parameter | Default | Meaning |
|---|---|---|
| `DEPLOY` | `true` | Untick to only test and build |
| `APP_DIR` | `/opt/ayon-transport` | Where the running app keeps `docker-compose.prod.yml`, `deploy.sh` and `.env` (mode 600) |

---

## 2. One-time server setup

```bash
# Docker Engine + compose plugin (skip if installed)
curl -fsSL https://get.docker.com | sh

# Let Jenkins use Docker (restart Jenkins so the new group applies)
sudo usermod -aG docker jenkins
sudo systemctl restart jenkins

# App directory owned by the jenkins user
sudo mkdir -p /opt/ayon-transport
sudo chown jenkins:jenkins /opt/ayon-transport

# Let deploy.sh open the app ports in ufw without a password prompt (optional)
echo 'jenkins ALL=(root) NOPASSWD: /usr/sbin/ufw' | sudo tee /etc/sudoers.d/jenkins-ufw
sudo chmod 440 /etc/sudoers.d/jenkins-ufw
```

**PostgreSQL and Redis (already installed).** Create the database and user once. Set the password in the file first
(same value as `DB_PASSWORD`):
```bash
sudo -u postgres psql -f deploy/sql/create_database.sql
sudo systemctl enable --now postgresql redis-server
```
Both can keep listening on `127.0.0.1`. `deploy.sh` checks that they're reachable before deploying.

> Jenkins itself usually uses port **8080**. The app uses **9080** (website) and **9082** (API), so they don't clash.

---

## 3. Ports and firewall

The containers use the **host network**, so they listen directly on the server:

| Service | Address | Default |
|---|---|---|
| Website (nginx) | `FRONTEND_BIND_ADDR:FRONTEND_PORT` | `0.0.0.0:9080` (public) |
| API (Spring Boot) | `BACKEND_BIND_ADDR:BACKEND_PORT` | `0.0.0.0:9082` (public); use `127.0.0.1` for private |
| PostgreSQL / Redis | your own installation | keep on `127.0.0.1` |

- **Host firewall:** `deploy.sh` runs `ufw allow` (or `firewalld`) for the website and API ports. With host networking,
  ufw really controls access. PostgreSQL and Redis are never opened.
- **Cloud firewall / security group:** you must also allow **9080** and **9082** (TCP) in your hosting provider's dashboard.
- **CORS:** the website (`:9080`) and API (`:9082`) are different origins. `CORS_ORIGINS` in the env file must list the
  website URL, e.g. `http://107.167.94.230:9080`.

---

## 4. What a run does

1. **Checkout** your branch. Reads the `VITE_*` values from the env file for the frontend build.
2. **Backend tests:** `docker build --target test` runs `gradle test`. No JDK is needed on the server.
3. **Build images:** `ayon-backend:<build>-<commit>` and `ayon-frontend:<build>-<commit>`, in parallel.
4. **Deploy** (only on `main`):
   - Validates the env file.
   - Installs `docker-compose.prod.yml`, `deploy.sh` and `.env` (mode 600, with `IMAGE_TAG` set to this build) into `APP_DIR`.
   - Runs `deploy.sh`.
5. **`deploy.sh`:**
   - Checks that PostgreSQL and Redis are reachable, then runs `docker compose up -d` and opens the ports.
   - Waits for `/actuator/health` and the website.
   - **On success:** records the tag and deletes old images. It keeps the current and the previous good version, for rollback.
   - **On failure:** prints the backend logs, **rolls back to the previous good version** and fails the build.

### Manual rollback
```bash
cd /opt/ayon-transport
docker image ls ayon-backend                    # see available tags
sudo -u jenkins IMAGE_TAG=<old-tag> docker compose -f docker-compose.prod.yml --env-file .env up -d
```

---

## 5. Gotchas
- **"permission denied … docker.sock":** the `jenkins` user isn't in the `docker` group yet, or Jenkins wasn't restarted.
- **"/opt/ayon-transport is not writable":** run the `mkdir` and `chown` commands from §2.
- **Changing the DB password:** change it in PostgreSQL first (`sudo -u postgres psql -c "ALTER USER ayon_app PASSWORD 'new';"`).
  Then update `DB_PASSWORD` in `ayon_transport.env`, re-upload it to `ayon-transport-env`, and run the job.
- **`ADMIN_PASSWORD`** is used only when the first owner account is created on an empty DB.
- **HTTPS:** when you add TLS, prefer `VITE_API_BASE_URL=""`. The website then calls the API through its own `/api`
  proxy, so no CORS is needed and 9082 can be closed to the public.
- **Backups:** add a cron job, e.g. `sudo -u postgres pg_dump ayon_transport | gzip > /backups/ayon-$(date +%F).sql.gz`.
