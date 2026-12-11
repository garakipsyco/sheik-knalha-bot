const { logEvent } = require('../../database/db.js')
module.exports = {
  name: 'status', description: 'Mostra o estado da Sheik Knalha', category: 'admin',
  async execute({ reply, isGroup, isBotAdm }) {
    if (!isGroup) return reply('Este comando só funciona em grupos.')
    const estado = isBotAdm ? 'Ativa e com permissão para moderar.' : 'Sem permissão para excluir mensagens: promova a Sheik Knalha a administradora.'
    return reply(`🧚 *SHEIK KNALHA*\n\nAntilink: ATIVO (todos os links enviados por membros)\nAção: apagar mensagem + aviso\nBoas-vindas: desativadas\nRegistros: SQLite\nPermissão administrativa: ${estado}`)
  }
}
