module.exports = {
  name: 'antilink', description: 'Consulta a política automática de links', category: 'admin', aliases: ['antilinkgp'],
  async execute({ reply, isGroup }) {
    if (!isGroup) return reply('Este comando só funciona em grupos.')
    return reply('🛡️ *ANTILINK SHEIK KNALHA*\n\nProteção permanentemente ativa. Links enviados por membros são apagados e recebem um aviso. Administradores do WhatsApp podem divulgar links. Não há punições adicionais.')
  }
}
