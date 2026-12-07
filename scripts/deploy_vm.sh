#!/bin/sh
# Deploy the committed code (git HEAD) to the Google Cloud VM and restart PerchBot there.
#
#   scripts/deploy_vm.sh            # code + docs snapshots
#   scripts/deploy_vm.sh --facts    # also data/perch_facts.json (the VM copy is backed up first)
#
# The VM is the live copy: perch.db, data/config.json (dashboard settings), data/x_posts.json and
# .env stay as they are there. Never run `npm start` on the Mac at the same time: two copies of the
# bot would answer every message twice.
set -e
VM="${PERCH_VM:-instance-20260821-210956}"
ZONE="${PERCH_VM_ZONE:-us-central1-a}"
WITH_FACTS=0
[ "$1" = "--facts" ] && WITH_FACTS=1

cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain -- src public public-console scripts repro legal docs tests searxng package.json package-lock.json Dockerfile docker-compose.yml docker-entrypoint.sh data)" ]; then
  echo "Commit your changes first: the deploy ships git HEAD." >&2
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Run a gcloud command, hiding the TLS warnings gcloud prints, keeping errors and the exit code.
quiet() { status=0; "$@" >"$TMP/out" 2>&1 || status=$?; grep -v -i -E "urllib3|InsecureRequest|warnings\.warn" "$TMP/out" || true; return $status; }
git archive --format=tar.gz -o "$TMP/src.tar.gz" HEAD
echo "Uploading $(git rev-parse --short HEAD) to $VM…"
quiet gcloud compute scp "$TMP/src.tar.gz" "$VM:~/perchbot/src.tar.gz" --zone "$ZONE" --quiet

KEEP="--exclude=data/config.json --exclude=data/x_posts.json"
[ "$WITH_FACTS" = 1 ] || KEEP="$KEEP --exclude=data/perch_facts.json"
quiet gcloud compute ssh "$VM" --zone "$ZONE" --quiet --command "
  set -e
  cd ~/perchbot
  if [ $WITH_FACTS = 1 ] && [ -f data/perch_facts.json ]; then sudo cp data/perch_facts.json data/backups/perch_facts.\$(date +%Y%m%d-%H%M%S).json; fi
  tar xzf src.tar.gz --exclude=data
  # data/ belongs to the container's user (uid 1000).
  sudo tar xzf src.tar.gz --no-same-owner $KEEP data
  sudo chown -R 1000:1000 data
  rm src.tar.gz
  if sudo docker compose up -d --build > deploy-compose.log 2>&1; then tail -2 deploy-compose.log; else tail -40 deploy-compose.log >&2; echo 'docker compose up failed (log: ~/perchbot/deploy-compose.log)' >&2; exit 1; fi
  sleep 30
  sudo docker ps --filter name=perchbot --format '{{.Names}}: {{.Status}}'
  sudo docker logs --tail 12 perchbot 2>&1 | grep -v ExperimentalWarning | grep -v trace-warnings || true
"
