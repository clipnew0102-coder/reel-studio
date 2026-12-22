#!/usr/bin/env bash
# Reel Studio installer — fresh VPS (4–8 GB RAM): Ubuntu 22.04/24.04, Debian 12, or AlmaLinux/Rocky/RHEL 8-9. Run as root:
#   curl -fsSL <raw-url>/install.sh | sudo bash
# or, from a clone:  sudo bash install.sh
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/clipnew0102-coder/reel-studio.git}"
APP=/opt/reel-studio
DATA=/var/lib/reel-studio
SVC_USER=reelstudio
HF_VERSION=0.10.59
PORT=8080

say()  { printf "\n\033[1;33m==> %s\033[0m\n" "$*"; }
ok()   { printf "\033[1;32m✔ %s\033[0m\n" "$*"; }
die()  { printf "\033[1;31m✘ %s\033[0m\n" "$*"; exit 1; }
ask()  { local v; read -r -p "$1" v </dev/tty || true; printf "%s" "$v"; }
asks() { local v; read -r -s -p "$1" v </dev/tty || true; echo >/dev/tty; printf "%s" "$v"; }

[ "$(id -u)" = 0 ] || die "Run as root (sudo)."
. /etc/os-release
FAMILY=""
case " $ID ${ID_LIKE:-} " in
  *" ubuntu "*|*" debian "*) FAMILY=deb ;;
  *" rhel "*|*" centos "*|*" fedora "*|*" almalinux "*|*" rocky "*) FAMILY=rhel ;;
esac
[ -n "$FAMILY" ] || die "Unsupported OS: $PRETTY_NAME. Use Ubuntu 22.04/24.04 or AlmaLinux/Rocky 8-9."
if [ -d /usr/local/cpanel ]; then die "cPanel is installed on this server. Please use a fresh VPS without cPanel."; fi

# ---------- questions ----------
DOMAIN="${DOMAIN:-}"; EMAIL="${EMAIL:-}"; ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"
if [ -z "$DOMAIN" ]; then
  echo "Dashboard address. Point a domain/subdomain's A record to this server's IP first (e.g. studio.example.com)."
  DOMAIN=$(ask "Domain (leave empty to use the server IP over plain http): ")
fi
if [ -n "$DOMAIN" ] && [ -z "$EMAIL" ]; then EMAIL=$(ask "Email for the free SSL certificate: "); fi
while [ ${#ADMIN_PASSWORD} -lt 8 ]; do
  ADMIN_PASSWORD=$(asks "Choose a dashboard password (min 8 characters): ")
done

# ---------- system packages ----------
say "Installing system packages ($PRETTY_NAME)"
PY=python3
if [ "$FAMILY" = deb ]; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -y
  apt-get install -y curl git ca-certificates gnupg ffmpeg python3-venv python3-pip build-essential nginx \
    certbot python3-certbot-nginx ufw fonts-liberation fonts-noto-color-emoji fonts-dejavu-core \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 \
    libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libxshmfence1 libx11-xcb1
  apt-get install -y libasound2t64 2>/dev/null || apt-get install -y libasound2
else
  dnf install -y epel-release || true
  dnf install -y curl git ca-certificates tar xz unzip gcc gcc-c++ make nginx python3.11 python3.11-pip \
    certbot python3-certbot-nginx policycoreutils-python-utils
  dnf install -y --skip-broken liberation-fonts dejavu-sans-fonts google-noto-emoji-color-fonts \
    nss atk at-spi2-atk cups-libs libdrm libxkbcommon libXcomposite libXdamage libXfixes libXrandr \
    mesa-libgbm pango cairo alsa-lib libxshmfence libX11 libXext libXtst gtk3 || true
  PY=python3.11
  # native npm modules (better-sqlite3) need a C++20 compiler and Python >= 3.8 for node-gyp
  # The OS compiler (gcc 8) is too old for C++20: add a newer one alongside it.
  for t in 13 12 14; do dnf install -y gcc-toolset-$t-gcc-c++ && [ -x /opt/rh/gcc-toolset-$t/root/usr/bin/g++ ] && break; done
  if ! command -v ffmpeg >/dev/null; then
    say "Installing ffmpeg (static build)"
    T=$(mktemp -d)
    curl -fL --retry 3 -o "$T/ff.tar.xz" https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-gpl.tar.xz
    tar -xf "$T/ff.tar.xz" -C "$T"
    install -m 755 "$T"/ffmpeg-*/bin/ffmpeg "$T"/ffmpeg-*/bin/ffprobe /usr/local/bin/
    rm -rf "$T"
  fi
  ln -sf /usr/local/bin/ffmpeg /usr/bin/ffmpeg 2>/dev/null || true
  ln -sf /usr/local/bin/ffprobe /usr/bin/ffprobe 2>/dev/null || true
fi

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  say "Installing Node.js 22"
  if [ "$FAMILY" = deb ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -y nodejs
  else
    curl -fsSL https://rpm.nodesource.com/setup_22.x | bash -
    dnf install -y nodejs
  fi
fi
ok "Node $(node -v), $(ffmpeg -version | head -1 | cut -d' ' -f1-3), $($PY --version)"

# Rendering needs memory: add swap on small servers.
if [ "$(swapon --show | wc -l)" -eq 0 ] && [ "$(awk '/MemTotal/{print int($2/1048576)}' /proc/meminfo)" -lt 12 ]; then
  say "Adding 4 GB swap"
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# ---------- app code ----------
say "Installing Reel Studio to $APP"
id "$SVC_USER" >/dev/null 2>&1 || useradd -m -s /bin/bash "$SVC_USER"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || echo /nonexistent)"
if [ -f "$SRC_DIR/server/index.js" ] && [ "$SRC_DIR" != "$APP" ]; then
  mkdir -p "$APP"; cp -a "$SRC_DIR/." "$APP/"
elif [ -d "$APP/.git" ]; then
  chown -R "$SVC_USER:$SVC_USER" "$APP"
  sudo -u "$SVC_USER" git -C "$APP" pull --ff-only
else
  git clone --depth 1 "$REPO_URL" "$APP"
fi
chown -R "$SVC_USER:$SVC_USER" "$APP"
NPM_PRE=""
if [ "$FAMILY" = rhel ]; then
  GT=""
  for t in 14 13 12; do if [ -x /opt/rh/gcc-toolset-$t/root/usr/bin/g++ ]; then GT=/opt/rh/gcc-toolset-$t/root/usr/bin; break; fi; done
  [ -n "$GT" ] || die "Could not install a newer C++ compiler (gcc-toolset). Run: dnf install -y gcc-toolset-13-gcc-c++ and send the output"
  NPM_PRE="export PATH=$GT:\$PATH CC=$GT/gcc CXX=$GT/g++ && "
  NPM_PRE="${NPM_PRE}export npm_config_python=$(command -v python3.11) && "
fi
echo "$NPM_PRE" > /etc/reel-studio.npmenv
sudo -u "$SVC_USER" bash -c "${NPM_PRE}cd $APP && npm ci --omit=dev --no-audit --no-fund"
# The bundled SQLite binary needs a newer glibc than EL8 has: build it here if it will not load.
SQLCHK="node -e \"new (require('better-sqlite3'))(':memory:')\""
if ! sudo -u "$SVC_USER" bash -c "cd $APP && $SQLCHK" >/dev/null 2>&1; then
  say "Building the database module for this OS (1-3 minutes)"
  sudo -u "$SVC_USER" bash -c "${NPM_PRE}cd $APP/node_modules/better-sqlite3 && npm run build-release"
  sudo -u "$SVC_USER" bash -c "cd $APP && $SQLCHK" || die "Database module still fails to load"
fi

# ---------- voice + captions (Python) ----------
say "Installing voice (Kokoro) and caption (Whisper) engines"
sudo -u "$SVC_USER" bash -c "cd $APP && $PY -m venv venv && venv/bin/pip install -q --upgrade pip && \
  venv/bin/pip install -q kokoro-onnx soundfile numpy faster-whisper"
mkdir -p "$APP/models/kokoro"
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  [ -s "$APP/models/kokoro/$f" ] || curl -fL --retry 3 -o "$APP/models/kokoro/$f" \
    "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f"
done
chown -R "$SVC_USER:$SVC_USER" "$APP/models"
sudo -u "$SVC_USER" bash -c "cd $APP && venv/bin/python -c \"from faster_whisper import WhisperModel; WhisperModel('base.en', device='cpu', compute_type='int8')\"" \
  && ok "Whisper model ready"
bash "$APP/scripts/ensure-espeak.sh" || true
if sudo -u "$SVC_USER" bash -c "cd /tmp && printf 'Reel Studio is ready.\n' > /tmp/rs-t.txt && \
  KOKORO_DIR=$APP/models/kokoro $APP/venv/bin/python $APP/agent/tools/tts.py /tmp/rs-t.txt /tmp/rs-t.wav"; then ok "Voice test passed"
else printf "\033[1;31m❌ Voice test FAILED — videos cannot be made until this works\033[0m\n"; fi

# ---------- HyperFrames: render browser + skills ----------
say "Installing the HyperFrames renderer and skills"
sudo -u "$SVC_USER" -H bash -c "cd ~ && npx -y hyperframes@$HF_VERSION browser ensure && \
  npx -y hyperframes@$HF_VERSION skills update hyperframes hyperframes-cli media-use hyperframes-registry </dev/null"
sudo -u "$SVC_USER" -H bash -c 'mkdir -p ~/.claude/skills && for d in ~/.agents/skills/*; do ln -sfn "$d" ~/.claude/skills/$(basename "$d"); done'
ok "HyperFrames ready"

# ---------- service ----------
say "Creating the service"
mkdir -p "$DATA" && chown -R "$SVC_USER:$SVC_USER" "$DATA"
HOST_BIND=127.0.0.1
cat > /etc/reel-studio.env <<EOF
DATA_DIR=$DATA
PORT=$PORT
HOST=$HOST_BIND
KOKORO_DIR=$APP/models/kokoro
HF_VERSION=$HF_VERSION
NODE_ENV=production
EOF
chmod 640 /etc/reel-studio.env; chgrp "$SVC_USER" /etc/reel-studio.env
sudo -u "$SVC_USER" -H env DATA_DIR="$DATA" node "$APP/server/index.js" --set-password "$ADMIN_PASSWORD" >/dev/null

cat > /etc/systemd/system/reel-studio.service <<EOF
[Unit]
Description=Reel Studio (AI reels: make, publish, reply)
After=network-online.target
Wants=network-online.target

[Service]
User=$SVC_USER
WorkingDirectory=$APP
EnvironmentFile=/etc/reel-studio.env
ExecStart=/usr/bin/node $APP/server/index.js
Restart=always
RestartSec=5
KillMode=mixed
TimeoutStopSec=30

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now reel-studio
install -m 755 "$APP/scripts/update.sh" /usr/local/bin/reel-studio-update
ln -sf /usr/local/bin/reel-studio-update /usr/bin/reel-studio-update

# ---------- web (nginx + SSL) ----------
say "Setting up the website"
SERVER_NAME="${DOMAIN:-_}"
NGX_SITE='server {
  listen 80 default_server;
  server_name '"$SERVER_NAME"';
  client_max_body_size 50m;
  location / {
    proxy_pass http://127.0.0.1:'"$PORT"';
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 300s;
  }
}'
if [ "$FAMILY" = deb ]; then
  echo "$NGX_SITE" > /etc/nginx/sites-available/reel-studio
  ln -sfn /etc/nginx/sites-available/reel-studio /etc/nginx/sites-enabled/reel-studio
  rm -f /etc/nginx/sites-enabled/default
else
  echo "$NGX_SITE" > /etc/nginx/conf.d/reel-studio.conf
  # the stock server block in nginx.conf also claims default_server on port 80
  sed -i -E 's/listen(\s+)80 default_server;/listen\180;/; s/listen(\s+)\[::\]:80 default_server;/listen\1[::]:80;/' /etc/nginx/nginx.conf
  if command -v getenforce >/dev/null && [ "$(getenforce)" != Disabled ]; then setsebool -P httpd_can_network_connect 1 || true; fi
fi
systemctl enable nginx >/dev/null 2>&1 || true
nginx -t && (systemctl reload nginx 2>/dev/null || systemctl restart nginx)

if [ "$FAMILY" = deb ]; then
  ufw allow OpenSSH >/dev/null; ufw allow 'Nginx Full' >/dev/null; ufw --force enable >/dev/null
elif systemctl is-active --quiet firewalld; then
  firewall-cmd --permanent --add-service=ssh --add-service=http --add-service=https >/dev/null; firewall-cmd --reload >/dev/null
fi

URL="http://$(curl -fsS https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
if [ -n "$DOMAIN" ]; then
  if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect; then
    URL="https://$DOMAIN"
  else
    echo "SSL failed (is the domain's A record pointing to this server?). Re-run later: certbot --nginx -d $DOMAIN"
    URL="http://$DOMAIN"
  fi
fi

sleep 2
systemctl is-active --quiet reel-studio && ok "Service running" || { journalctl -u reel-studio -n 30 --no-pager; die "Service failed to start"; }

cat <<EOF

────────────────────────────────────────────────────────
  🎬  Reel Studio is LIVE:  $URL
────────────────────────────────────────────────────────
  1. Open the link and log in with your password.
  2. Settings → paste your Claude API key and Zernio API key
     + Zernio profile / YouTube / Instagram account IDs → Save.
  3. Settings → System health: everything should be ✅.
  4. Schedule → set your daily times → turn ON "Full Auto".

  Update later:   sudo reel-studio-update
  Logs:           sudo journalctl -u reel-studio -f
EOF
