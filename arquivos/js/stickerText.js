/**
 * Gerador local de figurinhas de texto (TTP e ATTP)
 * Usa apenas sharp + FFmpeg do Termux — sem APIs externas
 */

const sharp = require('sharp')
const ffmpegPath = (process.env.FFMPEG_PATH || 'ffmpeg')
const { execFile } = require('child_process')
const { promisify } = require('util')
const fs = require('fs')
const path = require('path')
const os = require('os')

const exec = promisify(execFile)

// Cores RGB para o efeito arco-íris (ATTP)
const RAINBOW_COLORS = [
  '#FF0000', '#FF4000', '#FF8000', '#FFBF00',
  '#FFFF00', '#80FF00', '#00FF00', '#00FF80',
  '#00FFFF', '#0080FF', '#0000FF', '#8000FF',
  '#FF00FF', '#FF0080',
]

/**
 * Escapa caracteres especiais XML/SVG
 */
function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Quebra o texto em linhas respeitando o máximo de caracteres por linha
 */
function wrapText(text, charsPerLine) {
  const words = text.split(' ')
  const lines = []
  let current = ''

  for (const word of words) {
    const candidate = current ? current + ' ' + word : word
    if (candidate.length <= charsPerLine) {
      current = candidate
    } else {
      if (current) lines.push(current)
      // Se a palavra sozinha é maior que a linha, corta
      if (word.length > charsPerLine) {
        let remaining = word
        while (remaining.length > charsPerLine) {
          lines.push(remaining.slice(0, charsPerLine))
          remaining = remaining.slice(charsPerLine)
        }
        current = remaining
      } else {
        current = word
      }
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : [text]
}

/**
 * Calcula o melhor tamanho de fonte e linhas para o texto caber em 'size' px
 * Retorna { fontSize, lines }
 */
function calcLayout(text, size) {
  const padding = Math.round(size * 0.06)   // 6% de margem em cada lado
  const availW = size - padding * 2
  const availH = size - padding * 2

  // Arial Bold: largura média ≈ 0.58 * fontSize
  const CHAR_W_FACTOR = 0.58
  const LINE_H_FACTOR = 1.4

  // Testa fontes do maior para o menor até caber
  for (let fs = 130; fs >= 24; fs -= 4) {
    const charW = fs * CHAR_W_FACTOR
    const charsPerLine = Math.max(1, Math.floor(availW / charW))
    const lines = wrapText(text, charsPerLine)
    const totalH = lines.length * fs * LINE_H_FACTOR

    // Verifica se cabe verticalmente e cada linha cabe horizontalmente
    const longestLine = Math.max(...lines.map(l => l.length))
    if (totalH <= availH && longestLine * charW <= availW * 1.05) {
      return { fontSize: fs, lines }
    }
  }

  // Fallback mínimo
  const lines = wrapText(text, Math.floor(availW / (24 * CHAR_W_FACTOR)))
  return { fontSize: 24, lines }
}

/**
 * Monta o SVG com o texto já calculado
 */
function buildSvg(text, color, size = 512) {
  const { fontSize, lines } = calcLayout(text, size)

  const lineH = fontSize * 1.4
  const totalH = lines.length * lineH
  const startY = (size - totalH) / 2 + fontSize * 0.85  // baseline da 1ª linha
  const strokeW = Math.max(2, Math.round(fontSize * 0.08))

  const textEls = lines.map((line, i) =>
    `<text
      x="${size / 2}"
      y="${Math.round(startY + i * lineH)}"
      font-size="${fontSize}"
      font-family="Arial, Helvetica, sans-serif"
      font-weight="bold"
      text-anchor="middle"
      fill="${color}"
      stroke="#000000"
      stroke-width="${strokeW}"
      stroke-linejoin="round"
      paint-order="stroke fill"
    >${escapeXml(line)}</text>`
  ).join('\n    ')

  return `<svg
    width="${size}"
    height="${size}"
    viewBox="0 0 ${size} ${size}"
    xmlns="http://www.w3.org/2000/svg"
  >
    ${textEls}
  </svg>`
}

/**
 * TTP — figurinha estática com texto branco contornado
 * Retorna Buffer PNG (fundo transparente)
 */
async function createTtp(text) {
  const svg = buildSvg(text, '#FFFFFF')
  return sharp(Buffer.from(svg))
    .png()
    .toBuffer()
}

/**
 * ATTP — figurinha animada com texto em cores RGB arco-íris
 * Retorna Buffer WebP animado
 */
async function createAttp(text) {
  const tmpDir = path.join(os.tmpdir(), `attp_${Date.now()}_${Math.random().toString(36).slice(2)}`)
  fs.mkdirSync(tmpDir, { recursive: true })

  try {
    // Gera uma frame PNG para cada cor
    for (let i = 0; i < RAINBOW_COLORS.length; i++) {
      const svg = buildSvg(text, RAINBOW_COLORS[i])
      const framePath = path.join(tmpDir, `frame${String(i).padStart(3, '0')}.png`)
      await sharp(Buffer.from(svg)).png().toFile(framePath)
    }

    const outputPath = path.join(tmpDir, 'output.webp')

    // Combina frames em WebP animado via ffmpeg
    await exec(ffmpegPath, [
      '-y',
      '-framerate', '7',
      '-i', path.join(tmpDir, 'frame%03d.png'),
      '-vcodec', 'libwebp',
      '-loop', '0',
      '-compression_level', '4',
      '-quality', '85',
      '-pix_fmt', 'yuva420p',
      outputPath
    ])

    return fs.readFileSync(outputPath)
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
  }
}

module.exports = { createTtp, createAttp }
