const QRCode = require('qrcode')
const { getRandom } = require('../../arquivos/js/exports.js')
const fs = require('fs')

module.exports = {
  name: 'qr',
  description: 'Gera um QR Code de um texto ou link',
  category: 'cmds-aleatorios',
  aliases: ['qrcode', 'gerarqr'],
  async execute({ columbina, from, info, q, reply, reagir }) {
    if (!q) return reply([
      `╔━◈『 *QR CODE* 』◈`,
      `┃`,
      `┃ 𝄞 *Uso »* !qr <texto ou link>`,
      `┃ 𝄞 *Ex  »* !qr https://exemplo.com`,
      `┗━◈`,
    ].join('\n'))

    const out = getRandom('.png')
    try {
      await QRCode.toFile(out, q, { width: 512 })
      await reagir('✅')
      await columbina.sendMessage(from, {
        image: fs.readFileSync(out),
        caption: [
          `╔━◈『 *QR CODE* 』◈`,
          `┃`,
          `┃ 🔲 Gerado com sucesso!`,
          `┃ 𝄞 *Conteúdo »* ${q.length > 60 ? q.slice(0, 60) + '…' : q}`,
          `┗━◈`,
        ].join('\n')
      }, { quoted: info })
    } catch (e) {
      reply(`❌ Erro ao gerar QR Code: ${e.message}`)
    } finally {
      try { fs.unlinkSync(out) } catch {}
    }
  }
}
