FROM node:22-slim

# Fonts for the PNG table/card renderer (@resvg/resvg-js)
RUN apt-get update && apt-get install -y --no-install-recommends \
      fonts-dejavu-core fonts-dejavu-extra fonts-liberation fontconfig \
    && fc-cache -f \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production \
    DASHBOARD_PORT=3000 \
    DASHBOARD_HOST=0.0.0.0

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
# The signed-in input guard the sandbox runner enforces, shared with the bot's CLI agent.
COPY repro/signedInGuard.js ./repro/signedInGuard.js
COPY public ./public
COPY public-console ./public-console
COPY scripts ./scripts
# PerchBot's privacy policy (get_perchbot_privacy reads it)
COPY docs/PRIVACY.md ./docs/PRIVACY.md
COPY legal/privacy.md ./legal/privacy.md
# Seed data shipped with the image (the live DB lives in the mounted ./data volume)
COPY data/perch_facts.json data/competitors.json data/x_posts.json data/config.json ./seed/
COPY data/competitors ./seed/competitors
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh && mkdir -p /app/data && chown -R node:node /app

# node:sqlite prints an ExperimentalWarning at every start (and every `docker exec node`): noise in the logs.
ENV NODE_OPTIONS=--disable-warning=ExperimentalWarning
USER node
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.DASHBOARD_PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/index.js"]
