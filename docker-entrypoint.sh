#!/bin/sh
# Copy seed data into the data volume on first run (never overwrites existing files).
set -e
mkdir -p /app/data/competitors
for f in /app/seed/*.json; do
  [ -e "/app/data/$(basename "$f")" ] || cp "$f" /app/data/
done
for f in /app/seed/competitors/*; do
  [ -e "/app/data/competitors/$(basename "$f")" ] || cp "$f" /app/data/competitors/
done
exec "$@"
