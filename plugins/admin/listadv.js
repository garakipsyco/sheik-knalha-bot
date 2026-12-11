const { normalizeJid } = require('../../arquivos/js/exports.js')
const { getWarningCount } = require('../../database/db.js')

module.exports = {
  name: 'listadv',
  description: 'Mostra advertências de um membro',
  category: 'admin',
  aliases: ['myadv', 'veradv'],
  async execute({ columbina, from, info, args, reply, isGroup, isAdm, isDono, sender }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')

    const quoted = info.message?.extendedTextMessage?.contextInfo
    let target = quoted?.participant || quoted?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) target = sender

    const targetNorm = normalizeJid(target)
    const count = getWarningCount(from, targetNorm)
    const num = targetNorm.split('@')[0]
    const barra = '▓'.repeat(count) + '░'.repeat(Math.max(0, 3 - count))

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *ADVERTÊNCIAS* 』◈`,
        `┃`,
        `┃ 𝄞 *Usuário »* @${num}`,
        `┃ 𝄞 *Total   »* ${count}/3 ${barra}`,
        count >= 3
          ? `┃ ⛔ Limite atingido — considere banir!`
          : `┃ 𝄞 Use !warn para advertir, !rmadv para zerar.`,
        `┗━◈`,
      ].join('\n'),
      mentions: [targetNorm]
    }, { quoted: info })
  }
}
