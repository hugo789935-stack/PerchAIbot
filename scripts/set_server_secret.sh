#!/bin/sh
# Store one secret in the server's .env without it showing on screen, in the shell history or in a chat:
#   scripts/set_server_secret.sh DISCORD_CLIENT_SECRET
# It asks for the value (typing is hidden), replaces or adds NAME=value in ~/perchbot/.env on the server
# (mode 600) and restarts the bot container so it reads it. The value travels on ssh's input, never on a
# command line. Host: PERCH_HOST or .perch-host; key: PERCH_SSH_KEY or ~/.ssh/perch_repro_ed25519.
set -eu
NAME="${1:-}"
case "$NAME" in ''|*[!A-Z0-9_]*) echo "usage: scripts/set_server_secret.sh NAME (capital letters, digits and _)" >&2; exit 2 ;; esac
HOST="${PERCH_HOST:-$(cat "$(dirname "$0")/../.perch-host" 2>/dev/null || true)}"
[ -n "$HOST" ] || { echo "Set PERCH_HOST=user@server or write it to .perch-host" >&2; exit 2; }
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
printf '%s (hidden): ' "$NAME"
stty -echo 2>/dev/null || true
IFS= read -r VALUE || true
stty echo 2>/dev/null || true
printf '\n'
[ -n "$VALUE" ] || { echo "Nothing typed: nothing changed." >&2; exit 1; }
printf '%s' "$VALUE" | ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 "$HOST" "
  set -eu
  cd ~/perchbot
  umask 077
  VALUE=\$(cat)
  touch .env
  grep -v '^$NAME=' .env > .env.new || true
  printf '%s=%s\n' '$NAME' \"\$VALUE\" >> .env.new
  chmod 600 .env.new
  mv .env.new .env
  docker compose up -d --no-deps --force-recreate perchbot >/dev/null 2>&1
  echo 'Saved on the server. The bot is restarting with it (about a minute).'
"
