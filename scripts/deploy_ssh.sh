#!/bin/sh
# Deploy the committed code (git HEAD) to a plain SSH server (Akamai/Linode, Hetzner…) and restart
# PerchBot there. Same idea as deploy_vm.sh, without gcloud.
#
#   scripts/deploy_ssh.sh             # code + docs snapshots
#   scripts/deploy_ssh.sh --facts     # also data/perch_facts.json (the server copy is backed up first)
#   scripts/deploy_ssh.sh --build     # only build the images, don't (re)start the bot
#   scripts/deploy_ssh.sh --skip-tests  # don't run npm test first (it runs by default and must pass)
#
# It also (re)starts the repro sandbox (`repro` profile in docker-compose.yml): set PERCH_REPRO=0
# to leave it out.
#
# Server: PERCH_HOST (default below) with the key PERCH_SSH_KEY. First time: scripts/setup_host.sh.
# The server is the live copy: perch.db, data/config.json, data/x_posts.json and .env stay as they
# are there. Never run two copies of the bot at once (Mac, Google VM, this server): every message
# would be answered twice.
set -e
# The server lives in .perch-host (not in git) or PERCH_HOST.
HOST="${PERCH_HOST:-$(cat "$(dirname "$0")/../.perch-host" 2>/dev/null)}"
[ -n "$HOST" ] || { echo "Set PERCH_HOST=user@server or write it to .perch-host" >&2; exit 2; }
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
# Quoted once here, so a key path with spaces works.
run_ssh() { ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 "$@"; }
run_scp() { scp -q -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 "$@"; }
WITH_FACTS=0
BUILD_ONLY=0
SKIP_TESTS=0
PROFILE="--profile repro"
[ "${PERCH_REPRO:-1}" = 0 ] && PROFILE=""
for a in "$@"; do
  case "$a" in
    --facts) WITH_FACTS=1 ;;
    --build) BUILD_ONLY=1 ;;
    --skip-tests) SKIP_TESTS=1 ;;
    *) echo "Unknown option: $a" >&2; exit 2 ;;
  esac
done

cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain -- src public public-console scripts repro legal docs tests searxng package.json package-lock.json Dockerfile docker-compose.yml docker-entrypoint.sh data)" ]; then
  echo "Commit your changes first: the deploy ships git HEAD." >&2
  exit 1
fi

# Never ship a red build: the whole test suite runs on the committed code first.
if [ "$SKIP_TESTS" = 0 ]; then
  echo "Running the tests…"
  TEST_LOG="$(mktemp "${TMPDIR:-/tmp}/perch-deploy-tests.XXXXXX")"
  if ! npm test --silent > "$TEST_LOG" 2>&1; then
    tail -20 "$TEST_LOG" >&2
    echo "Tests failed: not deploying (full log in $TEST_LOG, --skip-tests to override)." >&2
    exit 1
  fi
  tail -1 "$TEST_LOG"
  rm -f "$TEST_LOG"
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git archive --format=tar.gz -o "$TMP/src.tar.gz" HEAD
echo "Uploading $(git rev-parse --short HEAD) to $HOST…"
run_ssh "$HOST" 'mkdir -p ~/perchbot/data'
run_scp "$TMP/src.tar.gz" "$HOST:perchbot/src.tar.gz"

KEEP="--exclude=data/config.json --exclude=data/x_posts.json"
[ "$WITH_FACTS" = 1 ] || KEEP="$KEEP --exclude=data/perch_facts.json"
run_ssh "$HOST" "
  set -e
  cd ~/perchbot
  mkdir -p data/backups
  if [ $WITH_FACTS = 1 ] && [ -f data/perch_facts.json ]; then cp data/perch_facts.json data/backups/perch_facts.\$(date +%Y%m%d-%H%M%S).json; fi
  tar xzf src.tar.gz --exclude=data
  # data/ belongs to the container's user (uid 1000).
  tar xzf src.tar.gz --no-same-owner $KEEP data
  # A brand-new server has none of the kept files yet; the image build needs them, so seed them once.
  for f in data/config.json data/x_posts.json data/perch_facts.json; do
    [ -f \"\$f\" ] || tar xzf src.tar.gz --no-same-owner \"\$f\"
  done
  chown -R 1000:1000 data
  # SearXNG (web search for the AI) rewrites files in its config folder as its own user.
  [ -d searxng ] && chmod -R a+rwX searxng
  # Job files between the bot and the repro sandbox: only those two (uid 1000) can read them.
  mkdir -p repro-jobs && chown 1000:1000 repro-jobs && chmod 700 repro-jobs
  rm src.tar.gz
  if [ $BUILD_ONLY = 1 ]; then docker compose $PROFILE build -q && echo 'Images built (bot not started).'; exit 0; fi
  [ -f .env ] || { echo 'No .env on the server: copy it first.' >&2; exit 1; }
  # The Cloudflare Tunnel (app./api.perchaibot.com) runs once its token is in .env.tunnel.
  TUNNEL=\$(grep -q '^TUNNEL_TOKEN=.' .env.tunnel 2>/dev/null && echo '--profile tunnel' || true)
  # A failed build must stop the deploy, not scroll past: the whole output goes to a file, its end is shown.
  if docker compose $PROFILE \$TUNNEL up -d --build > deploy-compose.log 2>&1; then
    tail -3 deploy-compose.log
  else
    tail -40 deploy-compose.log >&2
    echo 'docker compose up failed (full log: ~/perchbot/deploy-compose.log)' >&2
    exit 1
  fi
  # Old image layers and build cache older than a week pile up with every deploy (GBs): drop them.
  docker image prune -f >/dev/null 2>&1 || true
  docker builder prune -f --filter until=168h >/dev/null 2>&1 || true
  sleep 30
  docker ps --filter name=perch --format '{{.Names}}: {{.Status}}'
  docker logs --tail 12 perchbot 2>&1 | grep -v ExperimentalWarning | grep -v trace-warnings || true
  [ -z \"$PROFILE\" ] || docker logs --tail 3 perch-repro 2>&1
"
