const { normalizeJid } = require('../../arquivos/js/exports.js')
const { clearWarnings } = require('../../database/db.js')

module.exports = {
  name: 'rmadv',
  description: 'Remove advertências de um membro',
  category: 'admin',
  aliases: ['clearwarn', 'zeraradv'],
  async execute({ columbina, from, info, args, reply, reagir, isGroup, isAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')

    const quoted = info.message?.extendedTextMessage?.contextInfo
    let target = quoted?.participant || quoted?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) return reply('❗ Marque um usuário!')

    const targetNorm = normalizeJid(target)
    clearWarnings(from, targetNorm)
    const num = targetNorm.split('@')[0]
    await reagir('✅')
    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *ADV ZERADAS* 』◈`,
        `┃`,
        `┃ 𝄞 *Usuário »* @${num}`,
        `┃ 𝄞 Advertências zeradas com sucesso!`,
        `┗━◈`,
      ].join('\n'),
      mentions: [targetNorm]
    }, { quoted: info })
  }
}
