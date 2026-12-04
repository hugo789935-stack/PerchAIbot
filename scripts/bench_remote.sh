#!/bin/sh
# Try LOCAL, uncommitted code against the real free models without touching the live bot: copies src/,
# data/ (minus the DB) and the bench scripts to a scratch folder on the server and runs one of them in a
# throwaway container (same image and .env as the bot, its own copy of the database, no Discord login).
# It uses the bot's own API keys: NVIDIA allows ~40 requests a minute and OpenRouter's free tier 50 a day,
# shared with the live bot. The scripts pause between questions (--pace ms); don't run big batches back
# to back while members are active (a long night of tests used up OpenRouter's daily 50).
#
#   scripts/bench_remote.sh                                  # answers: default questions
#   scripts/bench_remote.sh --answers --q "Is Perch open source?|hi"
#   scripts/bench_remote.sh --models nvidia:nvidia/nemotron-3.5-lightning-30b-a3b
#   BENCH_SCRIPT=scripts/bench_triage.js scripts/bench_remote.sh   # forum triage on sample posts
set -e
# The server lives in .perch-host (not in git) or PERCH_HOST.
HOST="${PERCH_HOST:-$(cat "$(dirname "$0")/../.perch-host" 2>/dev/null)}"
[ -n "$HOST" ] || { echo "Set PERCH_HOST=user@server or write it to .perch-host" >&2; exit 2; }
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
OPTS="-i $KEY -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10"
SCRIPT="${BENCH_SCRIPT:-scripts/bench_ai.js}"
case "$SCRIPT" in scripts/bench_*.js) ;; *) echo "BENCH_SCRIPT must be scripts/bench_*.js" >&2; exit 2 ;; esac
cd "$(dirname "$0")/.."
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
COPYFILE_DISABLE=1 tar czf "$TMP/bench.tgz" --no-xattrs --exclude='data/perch.db*' --exclude='data/backups' --exclude='data/generated' src data scripts/bench_*.js package.json public/assets
# Arguments go through a JSON file, so quotes, | and line breaks in questions survive the remote shell.
node -e 'process.stdout.write(JSON.stringify(process.argv.slice(1)))' -- "$@" > "$TMP/args"
# No Discord login unless the script needs it (BENCH_DISCORD=1, e.g. bench_discord_owner.js in the test server).
TOKEN_FLAG="-e DISCORD_TOKEN="
[ "${BENCH_DISCORD:-0}" = 1 ] && TOKEN_FLAG=""
cat > "$TMP/run.sh" <<EOF
set -e
D=/tmp/perch-bench; rm -rf \$D; mkdir -p \$D; tar xzf /tmp/perch-bench.tgz -C \$D; rm /tmp/perch-bench.tgz
cp ~/perchbot/data/perch.db \$D/data/perch.db
chown -R 1000:1000 \$D
docker run --rm --network perchbot_default --env-file ~/perchbot/.env -e PERCHBOT_LIVE_TEST=1 $TOKEN_FLAG \\
  -v \$D/src:/app/src:ro -v \$D/data:/app/data -v \$D/scripts:/app/scripts:ro -v \$D/public/assets:/app/public/assets:ro -v /tmp/perch-bench.args:/tmp/args:ro \\
  --entrypoint node perchbot-perchbot:latest -e "process.chdir('/app'); process.argv = [process.argv[0], '/app/$SCRIPT', ...JSON.parse(require('fs').readFileSync('/tmp/args', 'utf8'))]; require('/app/$SCRIPT')" 2>&1 \\
  | grep -v -e ExperimentalWarning -e trace-warnings -e '^\[DB\]' -e '^\[DOCS\]' || true
rm -rf \$D /tmp/perch-bench.args /tmp/perch-bench.sh
EOF
scp -q $OPTS "$TMP/bench.tgz" "$HOST:/tmp/perch-bench.tgz"
scp -q $OPTS "$TMP/args" "$HOST:/tmp/perch-bench.args"
scp -q $OPTS "$TMP/run.sh" "$HOST:/tmp/perch-bench.sh"
ssh $OPTS "$HOST" 'sh /tmp/perch-bench.sh'
