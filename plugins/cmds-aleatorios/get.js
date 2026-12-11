module.exports = {
  name: 'getquoted',
  description: 'Mostra informações da mensagem marcada (donos e admins)',
  category: 'admin',
  aliases: ['getinfo', 'get'],
  async execute({
    info,
    reply,
    isDono,
    isAdmin,
    isGroupAdmin,
    isGroupAdmins
  }) {
    const temPermissao = permissao =>
      typeof permissao === 'function' ? Boolean(permissao()) : Boolean(permissao)

    const dono = temPermissao(isDono)
    const admin = [isAdmin, isGroupAdmin, isGroupAdmins].some(temPermissao)

    if (!dono && !admin) {
      return reply('❌ Apenas donos e administradores!')
    }

    try {
      const ctx = info.message?.extendedTextMessage?.contextInfo
      if (!ctx) return reply('Responda uma mensagem para ver as informações!')
      reply(JSON.stringify(ctx, null, 2))
    } catch (e) {
      reply(`Erro: ${e.message}`)
    }
  }
}
