# PerchBot repro sandbox: the real Perch CLI, Perch Terminal (Linux build) and the website, run from
# empty folders. No secrets and no bot data in here; see repro/runner.js.
FROM node:22-bookworm-slim

# Virtual screen + screenshots, headless Chromium, and what Perch Terminal (Electron) needs to start
# (its .deb lists libgtk-3-0 libnotify4 libnss3 libxss1 libxtst6 xdg-utils libatspi2.0-0 libuuid1 libsecret-1-0).
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl xz-utils git \
      xvfb xauth x11-utils xdotool imagemagick tmux xterm ffmpeg \
      chromium \
      libgtk-3-0 libnotify4 libnss3 libxss1 libxtst6 xdg-utils libatspi2.0-0 libuuid1 libsecret-1-0 \
      libgbm1 libasound2 libdrm2 libxshmfence1 libxkbfile1 libcups2 libatomic1 \
      fonts-liberation fonts-dejavu-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*

# Extra Node versions for the CLI checks (Node 22 is the image's own). Checked against nodejs.org's SHASUMS256.
ARG NODE_MAJORS="20 24 26"
RUN set -e; for m in $NODE_MAJORS; do \
      base="https://nodejs.org/dist/latest-v$m.x"; \
      curl -fsSL "$base/SHASUMS256.txt" -o /tmp/sums; \
      f=$(grep -o "node-v$m\.[0-9.]*-linux-x64\.tar\.xz" /tmp/sums | head -1); \
      curl -fsSL "$base/$f" -o "/tmp/$f"; \
      (cd /tmp && grep " $f\$" sums | sha256sum -c -); \
      mkdir -p "/opt/node/$m" && tar -xJf "/tmp/$f" -C "/opt/node/$m" --strip-components=1; \
      rm -f "/tmp/$f" /tmp/sums; \
    done; \
    mkdir -p /opt/node/22 && ln -s /usr/local/bin /opt/node/22/bin

WORKDIR /runner
COPY runner.js weblogin.js signedInGuard.js ./
RUN mkdir -p /jobs /cache && chown node:node /jobs /cache
USER node
ENV JOBS_DIR=/jobs CACHE_DIR=/cache NODE_DIR=/opt/node
CMD ["node", "/runner/runner.js"]
