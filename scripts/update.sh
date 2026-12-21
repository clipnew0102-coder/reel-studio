#!/usr/bin/env bash
# Update Reel Studio to the latest code and restart it. Run: sudo reel-studio-update
set -euo pipefail
APP=/opt/reel-studio
[ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }
sudo -u reelstudio git -C "$APP" pull --ff-only
PRE="$(cat /etc/reel-studio.npmenv 2>/dev/null || true)"
sudo -u reelstudio bash -c "${PRE}cd $APP && npm ci --omit=dev --no-audit --no-fund"
if ! sudo -u reelstudio bash -c "cd $APP && node -e \"new (require('better-sqlite3'))(':memory:')\"" >/dev/null 2>&1; then
  sudo -u reelstudio bash -c "${PRE}cd $APP/node_modules/better-sqlite3 && npm run build-release"
fi
systemctl restart reel-studio
echo "Updated and restarted ✔"
