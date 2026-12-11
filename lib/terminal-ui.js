'use strict'
const readline = require('readline/promises')
const { stdin, stdout } = require('process')

const RESET = '\x1b[0m'
const BOLD = '\x1b[1m'
const TTY = Boolean(stdout.isTTY) && !process.env.NO_COLOR
function rgb(hex) { const n = hex.replace('#',''); return [0,2,4].map(i => parseInt(n.slice(i,i+2),16)) }
function gradient(value, stops=['#4b4b52','#aeb0b8','#ffffff']) {
  const text = String(value ?? '')
  if (!TTY || !text.length) return text
  const colors = stops.map(rgb)
  return Array.from(text).map((ch,i) => {
    const t = text.length <= 1 ? 1 : i/(text.length-1)
    const seg = Math.min(colors.length-2, Math.floor(t*(colors.length-1)))
    const local = t*(colors.length-1)-seg
    const c = colors[seg].map((v,k)=>Math.round(v+(colors[seg+1][k]-v)*local))
    return `\x1b[38;2;${c.join(';')}m${ch}`
  }).join('')+RESET
}
function printBanner() {
  stdout.write('\x1b[2J\x1b[H')
  const title = '𝗦𝗛𝗘𝗜𝗞 𝗞𝗡𝗔𝗟𝗛𝗔'
  const width = Math.max(24, Math.min(60, Number(stdout.columns || 48)))
  const line = '═'.repeat(Math.min(width-4, 46))
  stdout.write(gradient(`\n╔${line}╗`, ['#45454b','#d4d4d8','#ffffff'])+'\n')
  stdout.write(gradient(`║${title.padStart(Math.floor((width-2+title.length)/2)).padEnd(width-2)}║`, ['#55555c','#c4c4ca','#ffffff'])+'\n')
  stdout.write(gradient(`╚${line}╝`, ['#45454b','#d4d4d8','#ffffff'])+'\n')
  stdout.write(`${gradient('Criador:', ['#777780','#eeeeF2'])} ${gradient('Sheik knalha', ['#bfc0c6','#ffffff'])}\n`)
  stdout.write(`${gradient('© Copyright. Todos os direitos reservados.', ['#777780','#d7d7dc'])}\n\n`)
}
async function chooseConnectionMode() {
  const arg = process.argv.find(a => ['--code','--qr'].includes(a))
  if (arg) return arg === '--code' ? 'code' : 'qr'
  if (!stdin.isTTY) throw new Error('Terminal interativo indisponível. Execute com --code ou --qr.')
  const rl = readline.createInterface({ input: stdin, output: stdout })
  try {
    while (true) {
      stdout.write(gradient('ESCOLHA O MODO DE CONEXÃO', ['#888891','#d6d6dc','#ffffff'])+'\n\n')
      stdout.write(gradient('1 - Código de Pareamento', ['#aaaaaf','#ffffff'])+'\n')
      stdout.write(gradient('2 - QR Code', ['#aaaaaf','#ffffff'])+'\n\n')
      const answer = (await rl.question('Selecione 1 ou 2: ')).trim()
      if (answer === '1') return 'code'
      if (answer === '2') return 'qr'
      stdout.write('Opção inválida. Digite 1 ou 2.\n\n')
    }
  } finally { rl.close() }
}
module.exports = { gradient, printBanner, chooseConnectionMode }
