#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
fail(){ printf '\n[ERRO] %s\n' "$*" >&2; exit 1; }
[[ -n "${PREFIX:-}" && -x "$(command -v pkg || true)" ]] || fail "Execute este instalador dentro do Termux oficial."
printf '\n[SHEIK KNALHA] Preparando ambiente Termux...\n'
pkg update -y
pkg install -y nodejs-lts npm python clang make pkg-config ffmpeg libvips python-yt-dlp
command -v node >/dev/null 2>&1 || fail "Node.js não foi instalado."
command -v npm >/dev/null 2>&1 || fail "npm não foi instalado."
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
(( NODE_MAJOR >= 20 )) || fail "Node.js 20 ou superior é necessário. Versão atual: $(node -v)"
export npm_config_build_from_source=true
export SHARP_FORCE_GLOBAL_LIBVIPS=1
export PKG_CONFIG_PATH="${PREFIX}/lib/pkgconfig:${PREFIX}/share/pkgconfig:${PKG_CONFIG_PATH:-}"
export FFMPEG_PATH="${PREFIX}/bin/ffmpeg"
export YOUTUBE_DL_DIR="${PREFIX}/bin"
export YOUTUBE_DL_FILENAME="yt-dlp"
export YOUTUBE_DL_SKIP_DOWNLOAD=1
mkdir -p database/BOT-QR database/users arquivos/json temp
chmod 700 database/BOT-QR 2>/dev/null || true
find database/BOT-QR -type f -exec chmod 600 {} \; 2>/dev/null || true
chmod 600 database/config.json 2>/dev/null || true
printf '\n[INFO] Instalando dependências Node.js para Android...\n'
npm install --omit=dev --no-audit --no-fund
printf '\n[OK] Instalação concluída. Execute: bash start.sh\n'
