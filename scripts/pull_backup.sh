#!/bin/sh
# Copy the newest nightly backup of PerchBot's database from the server to this Mac. A launchd agent
# (scripts/install_backup_agent.sh) runs it every day at 12:00 (or at the next wake-up if the Mac was
# asleep). Backups land in ~/PerchBot-backups: the 14 newest, plus one a week for about 3 months.
# Each copy is checked (gzip and SQLite's quick_check) before it counts; a broken one is kept aside as
# *.corrupt and the older good ones stay.
set -e
# The server lives in .perch-host (not in git) or PERCH_HOST.
HOST="${PERCH_HOST:-$(cat "$(dirname "$0")/../.perch-host" 2>/dev/null)}"
[ -n "$HOST" ] || { echo "Set PERCH_HOST=user@server or write it to .perch-host" >&2; exit 2; }
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
DEST="${PERCH_BACKUP_DIR:-$HOME/PerchBot-backups}"
mkdir -p "$DEST"
NEWEST=$(ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=15 "$HOST" 'ls -1t /root/perchbot/data/backups/perch-*.db.gz 2>/dev/null | head -1')
[ -n "$NEWEST" ] || { echo "$(date): no backup on the server yet"; exit 1; }
NAME=$(basename "$NEWEST")
DAY=$(echo "$NAME" | sed 's/perch-\(.*\)\.db\.gz/\1/')
scp -q -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes "$HOST:$NEWEST" "$DEST/$NAME.part"
scp -q -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes "$HOST:/root/perchbot/data/backups/config-$DAY.json" "$DEST/config-$DAY.json" 2>/dev/null || true

# Check it before it replaces anything: a readable gzip, and a database SQLite says is intact.
CHECK=$(mktemp)
trap 'rm -f "$CHECK"' EXIT
if ! gzip -t "$DEST/$NAME.part" 2>/dev/null || ! gunzip -c "$DEST/$NAME.part" > "$CHECK"; then
  mv "$DEST/$NAME.part" "$DEST/$NAME.corrupt"; echo "$(date): $NAME is not a valid gzip, kept as $NAME.corrupt"; exit 1
fi
if command -v sqlite3 >/dev/null 2>&1; then
  QC=$(sqlite3 "$CHECK" 'PRAGMA quick_check;' 2>&1 | head -1)
  if [ "$QC" != "ok" ]; then
    mv "$DEST/$NAME.part" "$DEST/$NAME.corrupt"; echo "$(date): $NAME failed quick_check ($QC), kept as $NAME.corrupt"; exit 1
  fi
  COUNTS=$(sqlite3 "$CHECK" "SELECT (SELECT COUNT(*) FROM messages) || ' messages, ' || (SELECT COUNT(*) FROM forum_reports) || ' tickets, ' || (SELECT COUNT(*) FROM ai_answers) || ' answers';" 2>/dev/null || echo '?')
fi
mv "$DEST/$NAME.part" "$DEST/$NAME"

# Keep the 14 newest, and the newest of each week for about 3 months.
NOW=$(date +%s)
SEEN=""
I=0
for f in $(ls -1 "$DEST"/perch-*.db.gz | sort -r); do
  I=$((I + 1))
  D=$(basename "$f" | sed 's/perch-\(.*\)\.db\.gz/\1/')
  TS=$(date -j -f %Y-%m-%d "$D" +%s 2>/dev/null || date -d "$D" +%s 2>/dev/null || echo "$NOW")
  WK=$(date -j -f %Y-%m-%d "$D" +%G-%V 2>/dev/null || date -d "$D" +%G-%V 2>/dev/null || echo "$D")
  if [ "$I" -le 14 ]; then SEEN="$SEEN $WK"; continue; fi
  case " $SEEN " in
    *" $WK "*) ;;
    *) if [ $(( (NOW - TS) / 86400 )) -le 92 ]; then SEEN="$SEEN $WK"; continue; fi ;;
  esac
  rm -f "$f" "$DEST/config-$D.json"
done
echo "$(date): saved $NAME ($(du -h "$DEST/$NAME" | cut -f1), quick_check ok${COUNTS:+, $COUNTS})"
