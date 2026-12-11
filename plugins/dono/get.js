module.exports = {
  name: 'getquoted',
  description: 'Mostra informações da mensagem marcada (debug)',
  category: 'dono',
  aliases: ['getinfo', 'get'],
  async execute({ info, reply, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono!')
    try {
      const ctx = info.message?.extendedTextMessage?.contextInfo
      if (!ctx) return reply('Responda uma mensagem para ver as informações!')
      reply(JSON.stringify(ctx, null, 2))
    } catch (e) {
      reply(`Erro: ${e.message}`)
    }
  }
}
