#!/bin/sh
# Copy the newest nightly backup of PerchBot's database from the server to this Mac. A launchd agent
# (scripts/install_backup_agent.sh) runs it every day at 12:00 (or at the next wake-up if the Mac was
# asleep). Backups land in ~/PerchBot-backups: the 14 newest, plus one a week for about 3 months.
# Each copy is checked (gzip and SQLite's quick_check) before it counts; a broken one is kept aside as
# *.corrupt (removed after 30 days) and the older good ones stay.
# Exit codes: 0 saved, 1 failed, 2 not configured, 3 saved but the server's newest backup is old (it stopped making them).
set -e
umask 077
# The server: PERCH_HOST, else the host file the installer writes next to this script, else the repo's .perch-host.
HERE="$(dirname "$0")"
HOST="${PERCH_HOST:-$(cat "$HERE/host" 2>/dev/null || cat "$HERE/../.perch-host" 2>/dev/null)}"
[ -n "$HOST" ] || { echo "$(date): set PERCH_HOST=user@server or run scripts/install_backup_agent.sh again" >&2; exit 2; }
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
DEST="${PERCH_BACKUP_DIR:-$HOME/PerchBot-backups}"
mkdir -p "$DEST"
chmod 700 "$DEST"
# Copies of every member's data: readable by this user only, the old ones too.
for f in "$DEST"/perch-*.db.gz "$DEST"/config-*.json; do [ -e "$f" ] && chmod 600 "$f"; done

run_ssh() { ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=15 "$@"; }
# A dropped connection is common enough (it happened): three tries before giving up.
fetch() {
  for try in 1 2 3; do
    scp -q -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=15 "$HOST:$1" "$2" && return 0
    rm -f "$2"
    [ "$try" = 3 ] || sleep 20
  done
  return 1
}

NEWEST=$(run_ssh "$HOST" 'ls -1t /root/perchbot/data/backups/perch-*.db.gz 2>/dev/null | head -1')
[ -n "$NEWEST" ] || { echo "$(date): no backup on the server yet"; exit 1; }
NAME=$(basename "$NEWEST")
# Only names the server writes (perch-YYYY-MM-DD.db.gz): nothing else is used in a path here.
echo "$NAME" | grep -Eq '^perch-[0-9]{4}-[0-9]{2}-[0-9]{2}\.db\.gz$' || { echo "$(date): unexpected backup name on the server: $NAME" >&2; exit 1; }
DAY=$(echo "$NAME" | sed 's/^perch-\(.*\)\.db\.gz$/\1/')

CHECK=$(mktemp)
trap 'rm -f "$CHECK" "$DEST/$NAME.part" "$DEST/config-$DAY.json.part"' EXIT
fetch "$NEWEST" "$DEST/$NAME.part" || { echo "$(date): could not copy $NAME from the server" >&2; exit 1; }
HAVE_CONF=0
fetch "/root/perchbot/data/backups/config-$DAY.json" "$DEST/config-$DAY.json.part" 2>/dev/null && HAVE_CONF=1

# Check it before it replaces anything: a readable gzip, and a database SQLite says is intact.
if ! gzip -t "$DEST/$NAME.part" 2>/dev/null || ! gunzip -c "$DEST/$NAME.part" > "$CHECK"; then
  mv "$DEST/$NAME.part" "$DEST/$NAME.corrupt"; echo "$(date): $NAME is not a valid gzip, kept as $NAME.corrupt"; exit 1
fi
COUNTS=""
if command -v sqlite3 >/dev/null 2>&1; then
  QC=$(sqlite3 "$CHECK" 'PRAGMA quick_check;' 2>&1 | head -1)
  if [ "$QC" != "ok" ]; then
    mv "$DEST/$NAME.part" "$DEST/$NAME.corrupt"; echo "$(date): $NAME failed quick_check ($QC), kept as $NAME.corrupt"; exit 1
  fi
  COUNTS=$(sqlite3 "$CHECK" "SELECT (SELECT COUNT(*) FROM messages) || ' messages, ' || (SELECT COUNT(*) FROM forum_reports) || ' tickets, ' || (SELECT COUNT(*) FROM ai_answers) || ' answers';" 2>/dev/null || echo '?')
fi
mv "$DEST/$NAME.part" "$DEST/$NAME"
[ "$HAVE_CONF" = 1 ] && mv "$DEST/config-$DAY.json.part" "$DEST/config-$DAY.json"

# Keep the 14 newest, and the newest of each week for about 3 months. Names sort by date; the glob keeps
# paths with spaces whole.
NOW=$(date +%s)
LIST=$(mktemp)
for f in "$DEST"/perch-*.db.gz; do [ -e "$f" ] && basename "$f"; done | grep -E '^perch-[0-9]{4}-[0-9]{2}-[0-9]{2}\.db\.gz$' | sort -r > "$LIST" || true
SEEN=""
I=0
while IFS= read -r n; do
  I=$((I + 1))
  D=$(echo "$n" | sed 's/^perch-\(.*\)\.db\.gz$/\1/')
  TS=$(date -j -f %Y-%m-%d "$D" +%s 2>/dev/null || date -d "$D" +%s 2>/dev/null || echo "$NOW")
  WK=$(date -j -f %Y-%m-%d "$D" +%G-%V 2>/dev/null || date -d "$D" +%G-%V 2>/dev/null || echo "$D")
  if [ "$I" -le 14 ]; then SEEN="$SEEN $WK"; continue; fi
  case " $SEEN " in
    *" $WK "*) ;;
    *) if [ $(( (NOW - TS) / 86400 )) -le 92 ]; then SEEN="$SEEN $WK"; continue; fi ;;
  esac
  rm -f "$DEST/$n" "$DEST/config-$D.json"
done < "$LIST"
rm -f "$LIST"
# Broken copies are kept a month to look at, then go.
find "$DEST" -maxdepth 1 -name '*.corrupt' -mtime +30 -exec rm -f {} + 2>/dev/null || true

echo "$(date): saved $NAME ($(du -h "$DEST/$NAME" | cut -f1)${COUNTS:+, quick_check ok, $COUNTS})"
# The server makes one every night: a newest copy older than 36 hours means it stopped.
DAY_TS=$(date -j -f %Y-%m-%d "$DAY" +%s 2>/dev/null || date -d "$DAY" +%s 2>/dev/null || echo "$NOW")
if [ $(( NOW - DAY_TS )) -gt $(( 36 * 3600 )) ]; then
  echo "$(date): WARNING: newest backup on the server is from $DAY" >&2
  exit 3
fi
