module.exports = {
  name: 'rebaixar',
  description: 'Remove admin de um membro',
  category: 'admin',
  aliases: ['demote', 'desadmin'],
  needBotAdmin: true,
  async execute({ columbina, from, info, args, reply, reagir, isGroup, isAdm, isBotAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')
    if (!isBotAdm) return reply('❌ Preciso ser admin para isso!')

    const quoted = info.message?.extendedTextMessage?.contextInfo
    let target = quoted?.participant || quoted?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) return reply('❗ Marque um admin para rebaixar!')

    try {
      await reagir('⏳')
      await columbina.groupParticipantsUpdate(from, [target], 'demote')
      await reagir('✅')
      await columbina.sendMessage(from, {
        text: [
          `╔━◈『 *REBAIXADO* 』◈`,
          `┃`,
          `┃ 📉 *@${target.split('@')[0]}* não é mais administrador.`,
          `┗━◈`,
        ].join('\n'),
        mentions: [target]
      }, { quoted: info })
    } catch (e) {
      await reagir('❌')
      reply(`❌ Erro: ${e.message}`)
    }
  }
}
