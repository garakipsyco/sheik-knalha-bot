'use strict'

const { listBotAdmins } = require('../../database/db.js')
const {
  usuarioEhDono
} = require('./_botadmHelper.cjs')

module.exports = {
  name: 'listbotadm',
  description: 'Lista os administradores internos do bot neste grupo',
  category: 'dono',
  aliases: ['botadms', 'listadmbot'],

  async execute({
    from,
    info,
    reply,
    isGroup,
    isDono,
    sender,
    columbina
  }) {
    if (!isGroup) return reply('❌ Este comando só funciona em grupos!')
    if (!usuarioEhDono(sender, isDono)) {
      return reply('❌ Apenas o dono do bot pode consultar esta lista!')
    }

    const rows = listBotAdmins(from)
    if (!rows.length) return reply('ℹ️ Não há administradores internos neste grupo.')

    // Remove duplicatas criadas para representar LID e número da mesma pessoa
    // na apresentação, mantendo a proteção no banco.
    const unique = []
    const seen = new Set()

    for (const row of rows) {
      const id = row.user_id
      const key = id.split('@')[0]
      if (seen.has(key)) continue
      seen.add(key)
      unique.push(id)
    }

    await columbina.sendMessage(from, {
      text: [
        '╔━◈『 *ADMINS INTERNOS* 』◈',
        '┃',
        ...unique.map((jid, index) =>
          `┃ ${index + 1}. @${jid.split('@')[0]}`
        ),
        '┗━◈'
      ].join('\n'),
      mentions: unique
    }, { quoted: info })
  }
}
