#!/bin/sh
# Sign the repro sandbox's Perch CLI in with the TEST account, without a browser on the server.
#
#   scripts/perch_login.sh start [github|google]   # prints a sign-in link
#   scripts/perch_login.sh finish                  # paste the final http://127.0.0.1:.../callback?... address (stdin)
#   scripts/perch_login.sh status                  # who is signed in (email hidden)
#   scripts/perch_login.sh logout                  # sign out and delete the saved session
#
# How it works: `perch login` runs inside the perch-repro container with PERCH_CLI_AUTH_DIR on the
# /cache volume and prints "Open this link on any device". Open it on your own device, sign in with
# the test account; the browser then lands on a page that doesn't load (http://127.0.0.1:<port>/callback?...).
# Copy that whole address and paste it into `finish`: it is replayed inside the container, where the
# CLI is still waiting on that port. The address works once, and the Perch CLI itself stops waiting
# 10 minutes after `start` (its own limit), so paste it within 10 minutes.
# On a Mac, skip the copying: `node scripts/perch_login_catch.js <port> .` listens on that 127.0.0.1 port,
# catches the callback when you sign in in Safari/Chrome there, and runs `finish` itself.
# Google's sign-in page stays blank inside in-app browsers (Discord, Claude): open the link in Safari/Chrome.
#
# Nobody types a password here. The session stays on the server's /cache volume (never in git, never
# sent to GitHub); repro jobs only use it when they ask for a signed-in run.
set -e
# The server lives in .perch-host (not in git) or PERCH_HOST.
HOST="${PERCH_HOST:-$(cat "$(dirname "$0")/../.perch-host" 2>/dev/null)}"
[ -n "$HOST" ] || { echo "Set PERCH_HOST=user@server or write it to .perch-host" >&2; exit 2; }
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
SSH="ssh -i $KEY -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 $HOST"
AUTH=/cache/perch-auth
# Newest cached CLI in the sandbox.
PERCH='$(ls -d /cache/cli/*/node22/node_modules/.bin/perch | sort -V | tail -1)'
HIDE_EMAIL="sed -E 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]+/<email hidden>/g'"

case "$1" in
  start)
    PROVIDER="${2:-github}"
    case "$PROVIDER" in github|google) ;; *) echo "Provider must be github or google" >&2; exit 2 ;; esac
    $SSH "docker exec perch-repro sh -c 'pkill -f \"[p]erch login\" 2>/dev/null; mkdir -p $AUTH /tmp/perch-login/home /tmp/perch-login/bin && chmod 700 $AUTH && printf \"#!/bin/sh\nexit 1\n\" > /tmp/perch-login/bin/xdg-open && chmod +x /tmp/perch-login/bin/xdg-open && rm -f /tmp/perch-login/out.txt'
      docker exec -d perch-repro sh -c 'cd /tmp/perch-login && HOME=/tmp/perch-login/home PATH=/tmp/perch-login/bin:\$PATH BROWSER=/tmp/perch-login/bin/xdg-open PERCH_CLI_AUTH_DIR=$AUTH timeout ${LOGIN_WAIT:-3600} $PERCH login $PROVIDER > /tmp/perch-login/out.txt 2>&1'
      sleep 4
      docker exec perch-repro sh -c 'cat /tmp/perch-login/out.txt'" | grep -E '^https://' || { echo "No sign-in link yet: run it again in a few seconds." >&2; exit 1; }
    echo
    echo "Open the link above, sign in with the TEST account, then copy the address the browser ends on"
    echo "(it starts with http://127.0.0.1:) and paste it into: scripts/perch_login.sh finish  (within 10 minutes)"
    ;;
  finish)
    if [ -t 0 ]; then printf 'Paste the http://127.0.0.1:... address and press Enter: ' >&2; fi
    IFS= read -r URL
    case "$URL" in "http://127.0.0.1:"*"/callback?"*) ;; *) echo "That isn't the http://127.0.0.1:<port>/callback?... address." >&2; exit 2 ;; esac
    printf '%s' "$URL" | $SSH "docker exec -i perch-repro node -e '
      let u = \"\"; process.stdin.on(\"data\", d => u += d).on(\"end\", async () => {
        if (!/^http:\/\/127\.0\.0\.1:\d+\/callback\?/.test(u.trim())) { console.log(\"bad address\"); process.exit(2); }
        try { const r = await fetch(u.trim(), { redirect: \"manual\" }); console.log(\"callback answered\", r.status); }
        catch (e) { console.log(\"callback failed:\", e.message, \"(did the 1-hour wait run out? start again)\"); process.exit(1); }
      });'
      sleep 3
      docker exec perch-repro sh -c 'cat /tmp/perch-login/out.txt | tail -3; HOME=/tmp/perch-login/home PERCH_CLI_AUTH_DIR=$AUTH $PERCH status'" | sh -c "$HIDE_EMAIL"
    ;;
  status)
    $SSH "docker exec perch-repro sh -c 'HOME=/tmp/perch-login/home PERCH_CLI_AUTH_DIR=$AUTH $PERCH status'" | sh -c "$HIDE_EMAIL"
    ;;
  logout)
    $SSH "docker exec perch-repro sh -c 'HOME=/tmp/perch-login/home PERCH_CLI_AUTH_DIR=$AUTH $PERCH logout; rm -rf $AUTH'"
    echo "Signed out; the saved session is deleted."
    ;;
  *)
    sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
    exit 2
    ;;
esac
