#!/bin/sh
# Sign the repro app agent (Perch AI Web and Perch Terminal) in with the TEST account, once.
#
#   scripts/perch_web_login.sh start     # opens chat.perchai.app inside the sandbox and a tunnel to it
#   scripts/perch_web_login.sh finish    # saves the signed-in session for the bot, closes everything
#   scripts/perch_web_login.sh status    # is there a saved session (no values shown)
#   scripts/perch_web_login.sh stop      # close without saving
#   scripts/perch_web_login.sh logout    # delete the saved session (the agent goes back to signed out)
#
# How it works: `start` runs Chromium in the sandbox (repro/weblogin.js) with DevTools on, reachable only
# through an SSH tunnel to localhost:9334 on this Mac. In Chrome open chrome://inspect/#devices, click
# "Configure…", add localhost:9334, then "inspect" under chat.perchai.app: the page shows up and takes
# clicks and typing. Sign in there with the TEST account (Continue with GitHub/Google), then run `finish`.
# The session (the perchai.app cookies) goes straight into the bot's data/repro-session.json (mode 600);
# nothing is printed. The bot refreshes it after each signed-in run, so it keeps working.
# Same idea as scripts/perch_login.sh (the CLI's sign-in).
set -e
# The server lives in .perch-host (not in git) or PERCH_HOST.
HOST="${PERCH_HOST:-$(cat "$(dirname "$0")/../.perch-host" 2>/dev/null)}"
[ -n "$HOST" ] || { echo "Set PERCH_HOST=user@server or write it to .perch-host" >&2; exit 2; }
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
SSH_OPTS="-i $KEY -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10"
SSH="ssh $SSH_OPTS $HOST"
PIDFILE="${TMPDIR:-/tmp}/perch-web-login-tunnel.pid"
SESSION=/root/perchbot/data/repro-session.json

close_tunnel() {
  if [ -f "$PIDFILE" ]; then kill "$(cat "$PIDFILE")" 2>/dev/null || true; rm -f "$PIDFILE"; fi
}

case "$1" in
  start)
    close_tunnel
    OUT=$($SSH "docker exec perch-repro node /runner/weblogin.js start")
    ADDR=$(printf '%s' "$OUT" | sed -n 's/^ready //p')
    printf '%s' "$ADDR" | grep -Eq '^172\.30\.250\.[0-9]{1,3}:9334$' || { echo "The sandbox didn't start Chromium: $OUT" >&2; exit 1; }
    ssh $SSH_OPTS -N -o ExitOnForwardFailure=yes -L "9334:$ADDR" "$HOST" </dev/null >/dev/null 2>&1 &
    echo $! > "$PIDFILE"
    sleep 2
    echo "Ready. In Chrome on this Mac:"
    echo "  1. Open chrome://inspect/#devices"
    echo "  2. Configure… → add localhost:9334 → Done"
    echo "  3. Under \"Remote Target\", click inspect below chat.perchai.app"
    echo "  4. Sign in there with the TEST account (Continue with GitHub or Google)"
    echo "  5. Back here: scripts/perch_web_login.sh finish"
    echo "-# The tunnel and the sandbox browser close on their own after 1 hour."
    ;;
  finish)
    $SSH "set -e; cd /root/perchbot; umask 077; docker exec perch-repro node /runner/weblogin.js finish > $SESSION.tmp || { rm -f $SESSION.tmp; exit 1; }; chown 1000:1000 $SESSION.tmp; mv $SESSION.tmp $SESSION"
    close_tunnel
    echo "Saved. The app agent now signs in with the test account (Perch AI Web and Perch Terminal)."
    ;;
  status)
    $SSH "cd /root/perchbot && docker compose exec -T perchbot node -e '
      const s = require(\"/app/src/services/reproAgent\").sessionInfo();
      console.log(s ? \`Saved session: \${s.cookies} cookies for \${s.domains.join(\", \")} · saved \${s.savedAt || \"?\"} · last refreshed \${s.refreshedAt || \"never\"}\` : \"No saved session: the app agent runs signed out.\");'"
    ;;
  stop)
    $SSH "docker exec perch-repro node /runner/weblogin.js stop" || true
    close_tunnel
    ;;
  logout)
    $SSH "rm -f $SESSION"
    echo "Deleted: the app agent runs signed out again."
    ;;
  *)
    sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
    exit 2
    ;;
esac
