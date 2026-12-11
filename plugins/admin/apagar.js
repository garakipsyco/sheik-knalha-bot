module.exports = {
  name: 'apagar',
  description: 'Apaga a mensagem marcada',
  category: 'admin',
  aliases: ['del', 'delete', 'deletar'],
  needBotAdmin: true,
  async execute({ columbina, from, info, reply, reagir, isGroup, isAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')

    const ctx = info.message?.extendedTextMessage?.contextInfo
    if (!ctx?.quotedMessage || !ctx?.stanzaId) return reply('❗ Responda a mensagem que quer apagar!')

    try {
      await reagir('🗑️')
      await columbina.sendMessage(from, {
        delete: {
          remoteJid: from,
          fromMe: false,
          id: ctx.stanzaId,
          participant: ctx.participant
        }
      })
      await reagir('✅')
    } catch (e) {
      await reagir('❌')
      reply(`❌ Não consegui apagar: ${e.message}`)
    }
  }
}
