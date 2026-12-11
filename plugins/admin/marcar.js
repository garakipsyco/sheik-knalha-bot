const { melhorJid } = require('../_utils/participantes.js')

module.exports = {
  name: 'marcar',
  description: 'Marca todos os membros do grupo',
  category: 'admin',
  aliases: ['tagall', 'todos', 'hidetag'],
  async execute({ columbina, from, info, q, reply, isGroup, isAdm, isDono, groupMembers }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')

    const membros = groupMembers.map(m => melhorJid(m)).filter(Boolean)
    if (!membros.length) return reply('❌ Grupo sem membros para marcar!')

    const aviso = q || 'Atenção membros do grupo!'
    const mencoes = membros.map(u => `┃ 👤 @${u?.split('@')[0] || u}`).join('\n')

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *MARCAÇÃO* 』◈`,
        `┃`,
        `┃ 📢 *${aviso}*`,
        `┃`,
        mencoes,
        `┗━◈`,
      ].join('\n'),
      mentions: membros
    }, { quoted: info })
  }
}
