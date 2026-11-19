#!/bin/sh
# Copy the newest nightly backup of PerchBot's database from the server to this Mac, keeping the
# last 8 here. A launchd agent (scripts/install_backup_agent.sh) runs it every Sunday (or at the next
# wake-up if the Mac was asleep). Backups land in ~/PerchBot-backups.
set -e
HOST="${PERCH_HOST:-root@172.104.249.218}"
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
DEST="${PERCH_BACKUP_DIR:-$HOME/PerchBot-backups}"
mkdir -p "$DEST"
NEWEST=$(ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=15 "$HOST" 'ls -1t /root/perchbot/data/backups/perch-*.db.gz 2>/dev/null | head -1')
[ -n "$NEWEST" ] || { echo "$(date): no backup on the server yet"; exit 1; }
NAME=$(basename "$NEWEST")
DAY=$(echo "$NAME" | sed 's/perch-\(.*\)\.db\.gz/\1/')
scp -q -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes "$HOST:$NEWEST" "$DEST/$NAME.part" && mv "$DEST/$NAME.part" "$DEST/$NAME"
scp -q -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes "$HOST:/root/perchbot/data/backups/config-$DAY.json" "$DEST/config-$DAY.json" 2>/dev/null || true
gzip -t "$DEST/$NAME"
# Keep the 8 newest.
ls -1t "$DEST"/perch-*.db.gz | tail -n +9 | while read -r f; do rm -f "$f" "$DEST/config-$(basename "$f" | sed 's/perch-\(.*\)\.db\.gz/\1/').json"; done
echo "$(date): saved $NAME ($(du -h "$DEST/$NAME" | cut -f1))"
