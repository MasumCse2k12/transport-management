#!/usr/bin/env bash
# Runs ON THE SERVER (installed into APP_DIR by Jenkins). Expects ./.env and ./docker-compose.prod.yml next to it.
# Starts the locally built images, opens firewall ports, health-checks, rolls back on failure,
# and removes old images (keeps the current and the previous good version).
set -euo pipefail
cd "$(dirname "$0")"

COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"
set -a; . ./.env; set +a

FRONTEND_PORT=${FRONTEND_PORT:-80}
BACKEND_PORT=${BACKEND_PORT:-8080}

echo "==> Deploying image tag ${IMAGE_TAG}"
# Pre-flight: the installed PostgreSQL / Redis must be reachable (bash /dev/tcp, no client tools needed)
for svc in "PostgreSQL ${DB_HOST:-localhost} ${DB_PORT:-5432}" "Redis ${REDIS_HOST:-localhost} ${REDIS_PORT:-6379}"; do
  set -- $svc
  if ! timeout 3 bash -c "exec 3<>/dev/tcp/$2/$3" 2>/dev/null; then
    echo "!! $1 is not reachable at $2:$3 — is it installed and running?"; exit 1
  fi
done
for img in ayon-backend ayon-frontend; do
  docker image inspect "$img:$IMAGE_TAG" >/dev/null 2>&1 || { echo "!! Image $img:$IMAGE_TAG not found (build it first)"; exit 1; }
done
$COMPOSE up -d --remove-orphans

# ---------- open ports to the outside network ----------
# The containers use the host network, so the host firewall (ufw/firewalld) really controls access.
# PostgreSQL/Redis are your own installations and are NOT opened here.
# Cloud firewalls (AWS Security Group, DigitalOcean/Hetzner firewall) must ALSO allow these ports.
open_port() {
  if command -v ufw >/dev/null 2>&1 && sudo -n ufw status 2>/dev/null | grep -q "Status: active"; then
    sudo -n ufw allow "$1/tcp" >/dev/null && echo "    ufw: allowed $1/tcp"
  elif command -v firewall-cmd >/dev/null 2>&1 && sudo -n firewall-cmd --state >/dev/null 2>&1; then
    sudo -n firewall-cmd --permanent --add-port="$1/tcp" >/dev/null && sudo -n firewall-cmd --reload >/dev/null \
      && echo "    firewalld: allowed $1/tcp"
  fi
}
echo "==> Firewall"
open_port "$FRONTEND_PORT"
[ "${BACKEND_BIND_ADDR:-0.0.0.0}" = "127.0.0.1" ] || open_port "$BACKEND_PORT"

# ---------- health check ----------
echo "==> Waiting for backend health on :$BACKEND_PORT"
healthy=false
for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:${BACKEND_PORT}/actuator/health" 2>/dev/null | grep -q '"UP"'; then
    healthy=true; break
  fi
  sleep 3
done
if $healthy && curl -fsS -o /dev/null "http://127.0.0.1:${FRONTEND_PORT}/"; then
  prev=$(cat .last_successful_tag 2>/dev/null || true)
  echo "${IMAGE_TAG}" > .last_successful_tag
  # Keep only the current and the previous good images (needed for rollback)
  for img in ayon-backend ayon-frontend; do
    docker image ls "$img" --format '{{.Tag}}' | grep -vxF -e "$IMAGE_TAG" -e "${prev:-none}" \
      | xargs -r -I{} docker image rm "$img:{}" >/dev/null 2>&1 || true
  done
  docker image prune -f >/dev/null
  echo "==> Deploy OK: frontend :${FRONTEND_PORT}, backend :${BACKEND_PORT}"
  exit 0
fi

# ---------- rollback ----------
echo "!! Health check failed. Recent backend logs:"
$COMPOSE logs --tail=80 backend || true
if [ -f .last_successful_tag ]; then
  prev=$(cat .last_successful_tag)
  echo "!! Rolling back to ${prev}"
  IMAGE_TAG="$prev" $COMPOSE up -d --remove-orphans
fi
exit 1
