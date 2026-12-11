module.exports = {
  name: 'linkgp',
  description: 'Mostra ou reseta o link de convite do grupo',
  category: 'admin',
  aliases: ['link', 'invite'],
  async execute({ columbina, from, info, args, reply, reagir, isGroup, isAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')

    const acao = (args[0] || '').toLowerCase()

    try {
      if (acao === 'reset' || acao === 'revogar') {
        await reagir('⏳')
        await columbina.groupRevokeInvite(from)
        const code = await columbina.groupInviteCode(from)
        await reagir('✅')
        reply([
          `╔━◈『 *LINK DO GRUPO* 』◈`,
          `┃`,
          `┃ 🔄 *Link resetado com sucesso!*`,
          `┃`,
          `┃ 🔗 https://chat.whatsapp.com/${code}`,
          `┗━◈`,
        ].join('\n'))
      } else {
        const code = await columbina.groupInviteCode(from)
        reply([
          `╔━◈『 *LINK DO GRUPO* 』◈`,
          `┃`,
          `┃ 🔗 https://chat.whatsapp.com/${code}`,
          `┃`,
          `┃ 𝄞 Use *!linkgp reset* para revogar.`,
          `┗━◈`,
        ].join('\n'))
      }
    } catch (e) {
      reply(`❌ Erro: ${e.message}`)
    }
  }
}
