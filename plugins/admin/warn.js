const { normalizeJid } = require('../../arquivos/js/exports.js')
const { addWarningEvent, getWarningCount } = require('../../database/db.js')

module.exports = {
  name: 'warn',
  description: 'Adverte um membro do grupo',
  category: 'admin',
  aliases: ['adv', 'advertir'],
  async execute({ columbina, from, info, args, q, reply, reagir, isGroup, isAdm, isDono, sender }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')

    const quoted = info.message?.extendedTextMessage?.contextInfo
    let target = quoted?.participant || quoted?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) return reply('❗ Marque um usuário para advertir!')

    const targetNorm = normalizeJid(target)
    const motivo = q.replace(/@\S+/g, '').trim() || 'sem motivo'
    const count = addWarningEvent(from, targetNorm, normalizeJid(sender), motivo)
    const num = targetNorm.split('@')[0]

    await reagir('⚠️')
    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *ADVERTÊNCIA* 』◈`,
        `┃`,
        `┃ 𝄞 *Usuário »* @${num}`,
        `┃ 𝄞 *Motivo  »* ${motivo}`,
        `┃ 𝄞 *Total   »* ${count}/3 ${'▓'.repeat(count)}${'░'.repeat(Math.max(0, 3 - count))}`,
        `┃`,
        count >= 3
          ? `┃ ⛔ *Limite atingido — considere banir!*`
          : `┃ 𝄞 Use !rmadv @usuario para zerar.`,
        `┗━◈`,
      ].join('\n'),
      mentions: [targetNorm]
    }, { quoted: info })
  }
}
