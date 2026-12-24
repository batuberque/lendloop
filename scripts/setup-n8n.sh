#!/usr/bin/env bash
# Starts n8n, stores both HMAC secrets as credentials, then imports and publishes the workflows. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env.n8n.local; set +a
: "${CONVEX_TO_N8N_SECRET:?missing in .env.n8n.local}" "${N8N_TO_CONVEX_SECRET:?missing in .env.n8n.local}"

wait_for_n8n() {
  for _ in $(seq 1 60); do
    curl -fs http://127.0.0.1:5678/healthz/readiness >/dev/null && return
    sleep 1
  done
  echo "n8n did not start, see: docker compose logs n8n" >&2
  exit 1
}

docker compose up -d
wait_for_n8n

# Through stdin, so the secrets do not appear in the process list or in the container environment.
docker compose exec -T n8n sh -c 'umask 077; cat > /tmp/c.json; n8n import:credentials --input=/tmp/c.json; s=$?; rm -f /tmp/c.json; exit $s' <<JSON
[
  {"id":"lendloopInbound","name":"LendLoop: Convex to n8n","type":"crypto","data":{"hmacSecret":"$CONVEX_TO_N8N_SECRET"}},
  {"id":"lendloopOutbound","name":"LendLoop: n8n to Convex","type":"crypto","data":{"hmacSecret":"$N8N_TO_CONVEX_SECRET"}}
]
JSON
docker compose exec -T n8n n8n import:workflow --separate --input=/workflows
for id in lendloopSignedCall lendloopErrors lendloopNotifications lendloopOverdue; do
  docker compose exec -T n8n n8n publish:workflow --id="$id"
done
# n8n registers published webhooks and schedules at startup.
docker compose restart n8n
wait_for_n8n
echo "n8n is ready on http://localhost:5678"
