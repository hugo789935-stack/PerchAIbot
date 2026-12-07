#!/bin/sh
# Install (or refresh) the daily launchd job on this Mac that runs pull_backup.sh. The script is
# copied to ~/.perchbot so launchd doesn't need access to the Downloads folder.
set -e
umask 077
# The copied script can't find the repo's .perch-host from ~/.perchbot: the server is resolved now and saved next to it.
HOST="${PERCH_HOST:-$(cat "$(dirname "$0")/../.perch-host" 2>/dev/null)}"
[ -n "$HOST" ] || { echo "Set PERCH_HOST=user@server or write it to .perch-host in the repo, then run this again." >&2; exit 2; }
mkdir -p "$HOME/.perchbot" "$HOME/PerchBot-backups"
chmod 700 "$HOME/.perchbot" "$HOME/PerchBot-backups"
printf '%s\n' "$HOST" > "$HOME/.perchbot/host"
chmod 600 "$HOME/.perchbot/host"
cp "$(dirname "$0")/pull_backup.sh" "$HOME/.perchbot/pull_backup.sh"
chmod 700 "$HOME/.perchbot/pull_backup.sh"
PLIST="$HOME/Library/LaunchAgents/com.perchbot.backup.plist"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.perchbot.backup</string>
  <key>ProgramArguments</key><array><string>/bin/sh</string><string>$HOME/.perchbot/pull_backup.sh</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>12</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$HOME/PerchBot-backups/pull.log</string>
  <key>StandardErrorPath</key><string>$HOME/PerchBot-backups/pull.log</string>
</dict></plist>
PL
launchctl bootout "gui/$(id -u)/com.perchbot.backup" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Installed: every day 12:00 → ~/PerchBot-backups"
