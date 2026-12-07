#!/bin/sh
# One-time setup of a fresh Ubuntu server (22.04 or 24.04) for PerchBot, run from the Mac over SSH:
#
#   scripts/setup_host.sh                         # uses PERCH_HOST / PERCH_SSH_KEY below
#   PERCH_HOST=root@1.2.3.4 scripts/setup_host.sh
#
# It updates the system, turns on automatic security updates, closes password logins (SSH
# keys only, so check your key works first: the script refuses to run otherwise), opens only
# SSH in the firewall, installs Docker with the compose plugin, and keeps the repro sandbox's
# network (docker-compose.yml, 172.30.250.0/24) off private ranges and the cloud metadata
# service. Safe to run again.
set -e
# The server lives in .perch-host (not in git) or PERCH_HOST.
HOST="${PERCH_HOST:-$(cat "$(dirname "$0")/../.perch-host" 2>/dev/null)}"
[ -n "$HOST" ] || { echo "Set PERCH_HOST=user@server or write it to .perch-host" >&2; exit 2; }
KEY="${PERCH_SSH_KEY:-$HOME/.ssh/perch_repro_ed25519}"
SSH="ssh -i $KEY -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10"

# Key login must work before password logins are switched off.
$SSH "$HOST" true || { echo "Can't log in to $HOST with $KEY. Add the key first." >&2; exit 1; }

$SSH "$HOST" 'sh -s' <<'REMOTE'
set -e
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get -y -q -o Dpkg::Options::=--force-confold upgrade
apt-get -y -q install ufw unattended-upgrades docker.io docker-compose-v2 ca-certificates curl
dpkg-reconfigure -f noninteractive unattended-upgrades

# SSH: keys only. Files in sshd_config.d are read in order and the first value wins, so 00- beats
# the cloud image's 50-cloud-init.conf.
cat > /etc/ssh/sshd_config.d/00-perchbot.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
EOF
sshd -t
systemctl reload ssh 2>/dev/null || systemctl restart ssh

# Firewall: only SSH in. The dashboard listens on 127.0.0.1 only (open it with an SSH tunnel).
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw allow OpenSSH >/dev/null
ufw --force enable >/dev/null

systemctl enable --now docker >/dev/null 2>&1
mkdir -p ~/perchbot/data

# Repro sandbox: it may reach the internet (npm, perchai.app), never private ranges or the metadata
# service at 169.254.169.254. Re-applied whenever Docker (re)starts.
cat > /usr/local/sbin/perch-repro-firewall <<'FW'
#!/bin/sh
SUB=172.30.250.0/24
# -w: wait for the xtables lock (Docker edits the tables at the same time when it starts).
IPT="iptables -w 10"
$IPT -N PERCH-REPRO 2>/dev/null || $IPT -F PERCH-REPRO
$IPT -A PERCH-REPRO -d "$SUB" -j RETURN
for net in 169.254.0.0/16 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 100.64.0.0/10; do
  $IPT -A PERCH-REPRO -d "$net" -j DROP
done
$IPT -N DOCKER-USER 2>/dev/null || true
$IPT -C DOCKER-USER -s "$SUB" -j PERCH-REPRO 2>/dev/null || $IPT -I DOCKER-USER -s "$SUB" -j PERCH-REPRO
# DOCKER-USER only sees forwarded traffic: the host itself (its SSH) is reached through INPUT. New
# connections from the sandbox to the host are dropped; answers to connections the host opens stay.
$IPT -C INPUT -s "$SUB" -m conntrack --ctstate NEW -j DROP 2>/dev/null || $IPT -I INPUT -s "$SUB" -m conntrack --ctstate NEW -j DROP
FW
chmod 755 /usr/local/sbin/perch-repro-firewall
cat > /etc/systemd/system/perch-repro-firewall.service <<'UNIT'
[Unit]
Description=Keep the PerchBot repro sandbox off private networks
After=docker.service
PartOf=docker.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/perch-repro-firewall

[Install]
WantedBy=docker.service
UNIT
systemctl daemon-reload
systemctl enable --now perch-repro-firewall >/dev/null 2>&1
mkdir -p ~/perchbot/repro-jobs && chown 1000:1000 ~/perchbot/repro-jobs && chmod 700 ~/perchbot/repro-jobs

echo "--- $(. /etc/os-release; echo $PRETTY_NAME) · $(nproc) CPU · $(free -m | awk '/Mem:/{print $2}') MB RAM"
sshd -T 2>/dev/null | grep -E '^(passwordauthentication|permitrootlogin) '
ufw status | head -5
docker --version
docker compose version
echo "repro firewall: $(iptables -w 10 -S PERCH-REPRO | grep -c DROP) blocked ranges, $(iptables -w 10 -S INPUT | grep -c 172.30.250.0) rule(s) keeping the sandbox off the host"
REMOTE
