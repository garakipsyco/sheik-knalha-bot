#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
fail(){ printf '\n[ERRO] %s\n' "$*" >&2; exit 1; }
command -v node >/dev/null 2>&1 || fail "Node.js não encontrado. Execute bash install.sh."
[[ -f package.json ]] || fail "package.json não encontrado."
[[ -d node_modules ]] || fail "Dependências ausentes. Execute bash install.sh."
export SHARP_FORCE_GLOBAL_LIBVIPS=1
export PKG_CONFIG_PATH="${PREFIX:-/data/data/com.termux/files/usr}/lib/pkgconfig:${PREFIX:-/data/data/com.termux/files/usr}/share/pkgconfig:${PKG_CONFIG_PATH:-}"
export FFMPEG_PATH="${PREFIX:-/data/data/com.termux/files/usr}/bin/ffmpeg"
export YOUTUBE_DL_DIR="${PREFIX:-/data/data/com.termux/files/usr}/bin"
export YOUTUBE_DL_FILENAME="yt-dlp"
export YOUTUBE_DL_SKIP_DOWNLOAD=1
mkdir -p database/BOT-QR database/users arquivos/json temp
PIDFILE="database/sheik-knalha.pid"
if [[ -f "$PIDFILE" ]]; then
  OLD_PID="$(cat "$PIDFILE" 2>/dev/null || true)"
  if [[ "$OLD_PID" =~ ^[0-9]+$ ]] && kill -0 "$OLD_PID" 2>/dev/null; then
    fail "Já existe uma instância ativa (PID $OLD_PID)."
  fi
  rm -f "$PIDFILE"
fi
echo "$$" > "$PIDFILE"
cleanup(){ rm -f "$PIDFILE"; }
trap cleanup EXIT INT TERM
printf '\n[SHEIK KNALHA] Iniciando...\n'
node index.js "$@"
