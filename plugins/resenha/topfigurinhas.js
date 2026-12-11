const Database = require('better-sqlite3')
const { resolverJidNoGrupo, numeroDoJid } = require('../_utils/participantes.js')
const db = new Database('./database/bot.db')

db.prepare(`
  CREATE TABLE IF NOT EXISTS sticker_stats (
    chat_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    count INTEGER DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (chat_id, user_id)
  )
`).run()

function addStickerCount(chatId, userId) {
  db.prepare(`
    INSERT INTO sticker_stats (chat_id, user_id, count)
    VALUES (?, ?, 1)
    ON CONFLICT(chat_id, user_id) DO UPDATE SET
      count = count + 1,
      updated_at = datetime('now')
  `).run(chatId, userId)
}

function topStickers(chatId, limit = 10) {
  return db.prepare(`
    SELECT user_id, count FROM sticker_stats
    WHERE chat_id = ?
    ORDER BY count DESC LIMIT ?
  `).all(chatId, limit)
}

module.exports = {
  name: 'topfigurinhas',
  description: 'Ranking dos maiores mandadores de figurinhas',
  category: 'resenha',
  aliases: ['topsticker', 'rankfig'],
  execute: async function({ columbina, from, info, reply, isGroup, groupMembers }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    const rows = topStickers(from, 10)
    if (!rows.length) return reply([
      `╔━◈『 *TOP FIGURINHAS* 』◈`,
      `┃`,
      `┃ 𝄞 Nenhuma figurinha registrada ainda!`,
      `┗━◈`,
    ].join('\n'))

    const medals = ['🥇','🥈','🥉','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟']
    const mentions = []
    const linhas = rows.map((row, i) => {
      const jid = resolverJidNoGrupo(row.user_id, groupMembers) || row.user_id
      const num = numeroDoJid(jid)
      if (jid) mentions.push(jid)
      return `┃ ${medals[i] || `${i + 1}.`} *@${num}* — ${row.count} fig.`
    }).join('\n')

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *TOP FIGURINHAS* 』◈`,
        `┃`,
        linhas,
        `┗━◈`,
      ].join('\n'),
      mentions: [...new Set(mentions)]
    }, { quoted: info })
  },
  _addStickerCount: addStickerCount
}
