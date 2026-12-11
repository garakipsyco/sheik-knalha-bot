module.exports = {
  name: 'sair',
  description: 'Bot sai do grupo',
  category: 'dono',
  aliases: ['leave'],
  async execute({ columbina, from, reply, reagir, isDono, isGroup }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')
    if (!isGroup) return reply('❌ Apenas em grupos!')
    await reagir('👋')
    await reply('👋 Até mais!')
    await columbina.groupLeave(from)
  }
}
