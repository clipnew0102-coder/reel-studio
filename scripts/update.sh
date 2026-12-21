#!/usr/bin/env bash
# Update Reel Studio to the latest code and restart it. Run: sudo reel-studio-update
set -euo pipefail
APP=/opt/reel-studio
[ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }
sudo -u reelstudio git -C "$APP" pull --ff-only
sudo -u reelstudio bash -c "cd $APP && npm ci --omit=dev --no-audit --no-fund"
systemctl restart reel-studio
echo "Updated and restarted ✔"
