# Deployment: Jenkins → GHCR → VPS

```mermaid
flowchart LR
  GH[GitHub repo] -- push webhook --> J[Jenkins]
  J -- 1. docker build --target test --> J
  J -- 2. build backend + frontend images --> J
  J -- 3. push --> REG[(GHCR<br/>ghcr.io/&lt;user&gt;)]
  J -- 4. scp compose + deploy.sh<br/>write .env from credentials --> S[VPS]
  S -- 5. pull images --> REG
  S -- 6. up -d, open ports,<br/>health check / rollback --> S
  S -. localhost .-> PG[(PostgreSQL<br/>installed on server)]
  S -. localhost .-> RD[(Redis<br/>installed on server)]
```

The server runs only two containers, **backend** and **frontend**, on the host network.
PostgreSQL and Redis are your own installations on the server, and the backend reaches them through `localhost`.

| File | Role |
|---|---|
| `Jenkinsfile` | Pipeline: Checkout → Backend tests → Build images (parallel) → Push → Deploy |
| `docker-compose.prod.yml` | Backend + frontend only (host network, images by tag, Swagger off) |
| `deploy/deploy.sh` | Runs on the server: pull → up → firewall → health check → **auto-rollback** |
| `deploy/envget.sh` | Reads a single value from the env file (used by the pipeline) |
| `ayon_transport.env.example` | Template of the env file you upload to Jenkins |

---

## 1. Secrets: GitHub vs Jenkins

**Jenkins cannot read GitHub Actions secrets.** They are only available to GitHub Actions runners. With Jenkins, the
equivalent store is **Jenkins Credentials** (Manage Jenkins → Credentials → System → Global → *Add Credentials*).
Credentials are encrypted at rest and masked (`****`) in build logs.

Create these **3 credentials** with these exact IDs:

| Credential ID | Kind | What to upload / enter |
|---|---|---|
| **`ayon-transport-env`** | **Secret file** | Your `ayon_transport.env` (DB, Redis, JWT, admin, ports, IP, registry, `VITE_*`) |
| `ayon-deploy-ssh` | SSH Username with private key | Username `deploy` + private key (see §2) |
| `ghcr-credentials` | Username with password | GitHub username + **Personal Access Token** with `write:packages`, `read:packages` |

How to add the secret file: *Manage Jenkins → Credentials → System → Global credentials → Add Credentials* →
Kind **Secret file** → *File*: choose `ayon_transport.env` → *ID*: `ayon-transport-env` → Create.
To change a setting later, edit your local file and use *Update* on the same credential to upload it again.

What the pipeline does with the file:
- **Checkout:** reads `REGISTRY` (image names) and `VITE_*` (frontend build args).
- **Deploy:** checks that the required keys exist and that `JWT_SECRET` has at least 32 characters. It SSHes to
  `DEPLOY_HOST` (or `SERVER_IP` if that's empty) and installs the file on the server as `/opt/ayon-transport/.env`
  (mode 600), with `IMAGE_TAG` set to the build being deployed.
- The file's contents are never printed to the build log.

Required keys: `DB_HOST DB_PORT DB_NAME DB_USER DB_PASSWORD REDIS_HOST REDIS_PORT JWT_SECRET ADMIN_PASSWORD FRONTEND_PORT BACKEND_PORT`
plus `REGISTRY` and `SERVER_IP` (or `DEPLOY_HOST`). See `ayon_transport.env.example`.

> Generate secrets with `openssl rand -hex 32` (letters and digits). A `$` in a value would be read as a variable by
> Docker Compose.

**Pipeline parameters** (*Build with Parameters*):

| Parameter | Default | Meaning |
|---|---|---|
| `DEPLOY` | `true` | Untick to only test and build |
| `APP_DIR` | `/opt/ayon-transport` | Install directory on the server |

---

## 2. Prepare the server (one time, Ubuntu 22.04/24.04)

```bash
# Docker Engine + compose plugin
curl -fsSL https://get.docker.com | sh

# Deploy user that Jenkins logs in as
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy
sudo mkdir -p /opt/ayon-transport && sudo chown deploy:deploy /opt/ayon-transport

# Let deploy.sh open firewall ports without a password prompt (ufw only)
echo 'deploy ALL=(root) NOPASSWD: /usr/sbin/ufw' | sudo tee /etc/sudoers.d/deploy-ufw
sudo chmod 440 /etc/sudoers.d/deploy-ufw

# SSH key for Jenkins (generate on your PC or on Jenkins)
ssh-keygen -t ed25519 -f ayon_deploy -N "" -C jenkins-deploy
sudo mkdir -p /home/deploy/.ssh
cat ayon_deploy.pub | sudo tee -a /home/deploy/.ssh/authorized_keys
sudo chown -R deploy:deploy /home/deploy/.ssh && sudo chmod 700 /home/deploy/.ssh && sudo chmod 600 /home/deploy/.ssh/authorized_keys
# → paste the PRIVATE key (ayon_deploy) into the Jenkins credential `ayon-deploy-ssh`
```

The server also needs `curl` (installed by default on Ubuntu).

**PostgreSQL and Redis (already installed).** Create the database and user once, then start the services:
```bash
sudo -u postgres psql -f deploy/sql/create_database.sql      # set the password in the file first
sudo sed -i 's/^# *requirepass .*/requirepass <your-redis-password>/' /etc/redis/redis.conf && sudo systemctl restart redis-server
sudo systemctl enable --now postgresql redis-server
```
Both can keep listening on `127.0.0.1` only. `deploy.sh` checks that they're reachable before deploying.

---

## 3. Opening ports to the outside network

Three layers decide whether a port can be reached from the internet:

1. **Listen address.** The containers use the host network, so each service listens directly on the server:
   - Website: `FRONTEND_BIND_ADDR:FRONTEND_PORT` (default `0.0.0.0:80`, public).
   - API: `BACKEND_BIND_ADDR:BACKEND_PORT` (default `0.0.0.0:8080`, public). Use `127.0.0.1` for private.
   - Your PostgreSQL and Redis keep their own settings (`listen_addresses`, `bind`). Keep them on `127.0.0.1`.
2. **Host firewall.** `deploy.sh` runs `ufw allow <port>/tcp` (or `firewalld`) for the website and API ports.
   With host networking Docker adds no iptables rules, so **ufw really controls access**. PostgreSQL and Redis are not opened.
3. **Cloud firewall / security group** (AWS, DigitalOcean, Hetzner, Azure…). You must allow the same TCP ports there
   (for example 80, 8080 and 22) in the provider's dashboard. Nothing on the server can open those for you.

Recommended setup: public **80/443**, backend reachable only through the frontend's `/api` proxy, and the DB private.
To manage the DB from your PC without exposing it, use an SSH tunnel:
```bash
ssh -L 5432:127.0.0.1:5432 deploy@<server>   # then connect pgAdmin/DBeaver to localhost:5432
```

---

## 4. Jenkins job setup

1. Install plugins: **Pipeline, Git, GitHub, Credentials Binding, Timestamper**. The Jenkins agent needs `docker`, `ssh` and `scp`.
2. *New Item* → **Multibranch Pipeline** (deploys only from `main`) or **Pipeline** → *Pipeline script from SCM*
   → your GitHub repo → script path `Jenkinsfile`.
3. In GitHub: repo → *Settings → Webhooks* → `https://<jenkins>/github-webhook/` (content type `application/json`, push events).
4. Run the first build with *Build with Parameters*.

### What a run does
1. **Backend tests**: `docker build --target test` runs `gradle test` inside the build image. No JDK is needed on the agent.
2. **Build images**: backend (`--target runtime`) and frontend (`tsc` type-check plus Vite build) in parallel, tagged `<build#>-<sha>` and `latest`.
3. **Push** to GHCR (only on `main`).
4. **Deploy** (only on `main`):
   - Copies `docker-compose.prod.yml` and `deploy.sh` to the server.
   - Writes `.env` (mode 600) **through SSH stdin**, so secrets never touch the Jenkins disk or command lines.
   - Logs the server into the registry, then runs `deploy.sh`.
5. **`deploy.sh`** pulls the images, runs `up -d` and opens the ports. It then polls `/actuator/health` and the frontend.
   - On success it records the tag in `.last_successful_tag`.
   - On failure it prints the backend logs, **rolls back to the last good tag** and fails the build.

### Manual rollback
```bash
ssh deploy@<server>
cd /opt/ayon-transport
IMAGE_TAG=<old-tag> docker compose -f docker-compose.prod.yml --env-file .env up -d
```
You can also re-run an older Jenkins build.

---

## 5. Gotchas
- **Changing the DB password.** Change it in PostgreSQL first (`sudo -u postgres psql -c "ALTER USER ayon_app PASSWORD 'new';"`),
  then update `DB_PASSWORD` in `ayon_transport.env`, re-upload it to the `ayon-transport-env` credential and redeploy.
- **Host networking is Linux-only.** That's fine for an Ubuntu server; on macOS/Windows run the backend with `./gradlew bootRun`.
- **`ayon-admin-password`** is used only when the first owner account is created on an empty DB.
- **HTTPS.** Put Caddy or nginx with certbot in front on 443 (or Cloudflare). After that, set `FRONTEND_PORT` to an internal
  port, set `PUBLIC_URL` to `https://…`, and close 8080 to the public.
- **Backups.** Add a cron job on the server:
  `docker compose -f /opt/ayon-transport/docker-compose.prod.yml exec -T postgres pg_dump -U ayon ayon_transport | gzip > /backups/ayon-$(date +%F).sql.gz`
