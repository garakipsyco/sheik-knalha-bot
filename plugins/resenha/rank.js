const { topActivity } = require('../../database/db.js')
const { resolverJidNoGrupo, numeroDoJid } = require('../_utils/participantes.js')

module.exports = {
  name: 'rank',
  description: 'Ranking dos membros mais ativos',
  category: 'resenha',
  aliases: ['ranking', 'rankativo', 'top'],
  async execute({ columbina, from, info, reply, isGroup, groupMembers }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    const rows = topActivity(from, 10)
    if (!rows.length) return reply('📊 Ranking vazio. Ninguém mandou mensagens ainda!')

    const medals = ['🥇','🥈','🥉','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟']

    const mentions = []
    const linhas = rows.map((row, i) => {
      const jid = resolverJidNoGrupo(row.user_id, groupMembers) || row.user_id
      const num = numeroDoJid(jid)
      if (jid) mentions.push(jid)
      const midia = row.media > 0 ? ` | ${row.media} mídia` : ''
      return `┃ ${medals[i] || `${i + 1}.`} *@${num}* — ${row.messages} msg${midia}`
    }).join('\n')

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *RANKING DE ATIVIDADE* 』◈`,
        `┃`,
        linhas,
        `┗━◈`,
      ].join('\n'),
      mentions: [...new Set(mentions)]
    }, { quoted: info })
  }
}
