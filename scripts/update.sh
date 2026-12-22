#!/usr/bin/env bash
# Update Reel Studio to the latest code and restart it. Run: sudo reel-studio-update
set -euo pipefail
APP=/opt/reel-studio
[ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }
sudo -u reelstudio git -C "$APP" pull --ff-only
# Always run the newest version of this script (it may have new steps).
if ! cmp -s "$APP/scripts/update.sh" /usr/local/bin/reel-studio-update; then
  install -m 755 "$APP/scripts/update.sh" /usr/local/bin/reel-studio-update
  ln -sf /usr/local/bin/reel-studio-update /usr/bin/reel-studio-update
  exec /usr/local/bin/reel-studio-update
fi
PRE="$(cat /etc/reel-studio.npmenv 2>/dev/null || true)"
sudo -u reelstudio bash -c "${PRE}cd $APP && npm ci --omit=dev --no-audit --no-fund"
if ! sudo -u reelstudio bash -c "cd $APP && node -e \"new (require('better-sqlite3'))(':memory:')\"" >/dev/null 2>&1; then
  sudo -u reelstudio bash -c "${PRE}cd $APP/node_modules/better-sqlite3 && npm run build-release"
fi
bash "$APP/scripts/ensure-espeak.sh" || true
echo "Testing the voice…"
if sudo -u reelstudio bash -c "cd /tmp && printf 'Reel Studio voice test.\n' > /tmp/rs-t.txt && \
   KOKORO_DIR=$APP/models/kokoro $APP/venv/bin/python $APP/agent/tools/tts.py /tmp/rs-t.txt /tmp/rs-t.wav"; then
  echo "✔ Voice works"
else
  echo "❌ Voice test FAILED — send a screenshot of the lines above"
fi
systemctl restart reel-studio
echo "Updated and restarted ✔"
