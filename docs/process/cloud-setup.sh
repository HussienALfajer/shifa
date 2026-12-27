#!/bin/bash
# Shifa cloud session setup: Node 24, Docker with a registry mirror, pinned Flutter, deps.
# The copy that runs is pasted into the cloud environment `shifa` of each Claude account
# (docs/process/cloud-sessions.md, section 3). Change it here, then paste it in both.
set -euo pipefail
# Node 24 (.nvmrc) first on PATH for every shell; pnpm 12.4.1 is preinstalled.
export NVM_DIR=/opt/nvm; set +u; . /opt/nvm/nvm.sh; nvm install 24 >/dev/null; set -u
N24="$(dirname "$(nvm which 24)")"
mkdir -p /root/.local/bin   # ahead of /opt/node22/bin on PATH
for t in node npm npx corepack; do ln -sf "$N24/$t" "/root/.local/bin/$t"; done
# Sandbox tools that `pnpm env:check` expects.
apt-get install -y -qq bubblewrap socat >/dev/null 2>&1 \
  || { apt-get update -qq && apt-get install -y -qq bubblewrap socat >/dev/null; }
# Docker Hub refuses anonymous pulls here (429); pull through Google's mirror.
mkdir -p /etc/docker
echo '{"registry-mirrors":["https://mirror.gcr.io"]}' > /etc/docker/daemon.json
# Flutter as pinned in ci.yml (version + SHA-256), like CI; read via SHIFA_FLUTTER_ROOT.
if [ -f shifa/.github/workflows/ci.yml ]; then
  V="$(grep -m1 -oP 'FLUTTER_VERSION: \K\S+' shifa/.github/workflows/ci.yml)"
  S="$(grep -m1 -oP 'FLUTTER_SHA256: \K\S+' shifa/.github/workflows/ci.yml)"
  if [ "$(cat /opt/flutter/version 2>/dev/null)" != "$V" ]; then
    A="/tmp/flutter_linux_${V}-stable.tar.xz"
    curl -fsSL -o "$A" "https://storage.googleapis.com/flutter_infra_release/releases/stable/linux/${A##*/}"
    echo "$S  $A" | sha256sum --check --strict
    rm -rf /opt/flutter && tar -xJf "$A" -C /opt && rm "$A"
    git config --global --add safe.directory /opt/flutter
    /opt/flutter/bin/flutter --disable-analytics >/dev/null
    /opt/flutter/bin/flutter --version >/dev/null
  fi
fi
# Sandboxed commands can write only files root owns (the archive unpacks as nobody), and
# Flutter writes /opt/flutter/bin/cache and ~/.dart-tool on every run.
if [ -d /opt/flutter ]; then chown -R root:root /opt/flutter; fi
mkdir -p /root/.dart-tool
# Every shell: Node 24 first, Flutter root, Docker daemon started on demand.
cat > /etc/profile.d/zz-shifa.sh <<EOF
export PATH="$N24:\$PATH"
export SHIFA_FLUTTER_ROOT=/opt/flutter
if [ "\$(id -u)" = 0 ] && ! pgrep -x dockerd >/dev/null 2>&1; then
  (setsid dockerd >/var/log/dockerd.log 2>&1 &)
fi
EOF
# Dependencies (lockfile must match, as in CI).
if [ -d shifa ]; then
  (cd shifa && PATH="$N24:$PATH" pnpm install --frozen-lockfile)
  # pnpm 12 fetched for packageManager can keep a placeholder instead of its native binary,
  # which makes turbo fail with "Exec format error"; run its install step.
  for d in /root/.local/share/pnpm/.tools/pnpm/*/node_modules/pnpm; do
    if [ -f "$d/install.js" ] && [ "$(head -c4 "$d/pnpm" | tail -c3)" != ELF ]; then
      (cd "$d" && PATH="$N24:$PATH" node install.js)
    fi
  done
  mkdir -p shifa/.fvm && ln -sfn /opt/flutter shifa/.fvm/flutter_sdk   # git-ignored FVM link
  (cd shifa && /opt/flutter/bin/flutter pub get --enforce-lockfile)
  # Chromium of the pinned playwright package (the image ships an older one), as ci.yml does;
  # downloads from cdn.playwright.dev.
  (cd shifa && PATH="$N24:$PATH" PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers \
    pnpm --filter @shifa/ui exec playwright install chromium)
fi
# Cloud only (OD-83): no Bash sandbox, so Testcontainers, the Docker suites and Playwright run
# in the session. Git-ignored local settings outrank .claude/settings.json; WSL2 is unchanged.
if [ -d shifa ]; then
  printf "%s\n" "{\"sandbox\": {\"enabled\": false}}" > shifa/.claude/settings.local.json
fi
