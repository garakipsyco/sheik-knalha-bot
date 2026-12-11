#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

fail() {
    printf '\n[ERRO] %s\n' "$*" >&2
    exit 1
}

info() { printf '\n[INFO] %s\n' "$*"; }
ok()   { printf '[OK] %s\n' "$*"; }

[[ -n "${PREFIX:-}" ]] || fail "Execute dentro do Termux oficial."
command -v pkg >/dev/null 2>&1 || fail "Comando pkg não encontrado."

printf '\n====================================\n'
printf '       SHEIK KNALHA INSTALLER\n'
printf '       TERMUX / ANDROID ARM64\n'
printf '====================================\n'

# 1. Sistema
info "Atualizando repositórios..."
pkg update -y

info "Instalando dependências do sistema..."
pkg install -y \
    nodejs-lts npm python clang make pkg-config \
    ffmpeg libvips python-yt-dlp git

# 2. Verificações
command -v node >/dev/null || fail "Node.js ausente."
command -v npm >/dev/null || fail "npm ausente."
command -v python >/dev/null || fail "Python ausente."
command -v ffmpeg >/dev/null || fail "FFmpeg ausente."
command -v yt-dlp >/dev/null || fail "yt-dlp ausente."

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
(( NODE_MAJOR >= 20 )) || fail "Node.js 20 ou superior necessário."

ARCH="$(uname -m)"
[[ "$ARCH" == "aarch64" ]] || fail "Arquitetura não suportada: $ARCH"

ok "Node.js $(node -v)"
ok "npm $(npm -v)"
ok "Python $(python --version)"
ok "Arquitetura $ARCH"

# 3. Ambiente nativo
export SHARP_FORCE_GLOBAL_LIBVIPS=1
export PKG_CONFIG_PATH="$PREFIX/lib/pkgconfig:$PREFIX/share/pkgconfig:${PKG_CONFIG_PATH:-}"
export FFMPEG_PATH="$PREFIX/bin/ffmpeg"
export YOUTUBE_DL_DIR="$PREFIX/bin"
export YOUTUBE_DL_FILENAME="yt-dlp"
export YOUTUBE_DL_SKIP_DOWNLOAD=1

# 4. Estrutura
info "Preparando diretórios..."

mkdir -p \
    database/BOT-QR \
    database/users \
    arquivos/json \
    temp

chmod 700 database/BOT-QR 2>/dev/null || true
find database/BOT-QR -type f -exec chmod 600 {} \; 2>/dev/null || true
chmod 600 database/config.json 2>/dev/null || true

[[ -f package.json ]] || fail "package.json não encontrado."
[[ -f package-lock.json ]] || fail "package-lock.json não encontrado."
[[ -d vendor/systemzero-baileys ]] || fail "Baileys local não encontrado."
[[ -f database/config.json ]] || fail "database/config.json ausente."

# 5. Dependências Node
info "Instalando dependências do projeto..."

npm ci --omit=dev --no-audit --no-fund

# 6. Compilação dos módulos nativos
info "Compilando módulos nativos..."

npm rebuild better-sqlite3 sharp

# 7. Teste SQLite
info "Testando SQLite..."

node <<'NODE'
const Database = require('better-sqlite3');
const db = new Database(':memory:');
db.prepare('SELECT 1 AS resultado').get();
db.close();
console.log('SQLite funcionando.');
NODE

# 8. Teste Sharp
info "Testando Sharp e libvips..."

node <<'NODE'
const sharp = require('sharp');

console.log('Sharp:', sharp.versions.sharp);
console.log('libvips:', sharp.versions.vips);
NODE

# 9. Teste FFmpeg e yt-dlp
info "Testando ferramentas de mídia..."

ffmpeg -version >/dev/null
yt-dlp --version

# 10. Teste dependências principais
info "Verificando dependências Node..."

node <<'NODE'
const packages = [
  'axios',
  'better-sqlite3',
  'lru-cache',
  'sharp',
  'qrcode',
  'qrcode-terminal',
  'yt-dlp-exec',
  '@systemzero/baileys'
];

for (const name of packages) {
  try {
    require.resolve(name);
    console.log('[OK]', name);
  } catch (error) {
    console.error('[FALHA]', name, error.message);
    process.exitCode = 1;
  }
}
NODE

# 11. Permissões
chmod +x install.sh start.sh

printf '\n====================================\n'
printf '     INSTALAÇÃO CONCLUÍDA\n'
printf '====================================\n'
printf '\nExecute: npm start\n\n'
