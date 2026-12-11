module.exports = {
  name: 'promover',
  description: 'Promove um membro a admin',
  category: 'admin',
  aliases: ['promote', 'admin'],
  needBotAdmin: true,
  async execute({ columbina, from, info, args, reply, reagir, isGroup, isAdm, isBotAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')
    if (!isBotAdm) return reply('❌ Preciso ser admin para isso!')

    const quoted = info.message?.extendedTextMessage?.contextInfo
    let target = quoted?.participant || quoted?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) return reply('❗ Marque um membro para promover!')

    try {
      await reagir('⏳')
      await columbina.groupParticipantsUpdate(from, [target], 'promote')
      await reagir('✅')
      await columbina.sendMessage(from, {
        text: [
          `╔━◈『 *PROMOVIDO* 』◈`,
          `┃`,
          `┃ 👑 *@${target.split('@')[0]}* agora é administrador!`,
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
