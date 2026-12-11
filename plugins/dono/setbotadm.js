'use strict'

const { addBotAdmin } = require('../../database/db.js')
const {
  usuarioEhDono,
  obterAlvo,
  idsRelacionados
} = require('./_botadmHelper.cjs')

module.exports = {
  name: 'setbotadm',
  description: 'Concede permissão administrativa interna do bot neste grupo',
  category: 'dono',
  aliases: ['addbotadm', 'botadmadd'],

  async execute({
    from,
    info,
    args,
    reply,
    reagir,
    isGroup,
    isDono,
    sender,
    groupMembers = [],
    columbina
  }) {
    if (!isGroup) return reply('❌ Este comando só funciona em grupos!')
    if (!usuarioEhDono(sender, isDono)) {
      return reply('❌ Apenas o dono do bot pode conceder administrador interno!')
    }

    const target = obterAlvo({ info, args })
    if (!target) return reply('❗ Use: !setbotadm @usuario')

    const ids = idsRelacionados(target, groupMembers)
    if (!ids.length) return reply('❌ Não consegui identificar o usuário.')

    for (const id of ids) addBotAdmin(from, id, sender)

    const mentionJid =
      ids.find(id => id.endsWith('@s.whatsapp.net')) ||
      ids.find(id => id.endsWith('@lid')) ||
      target

    await reagir('🛡️').catch(() => {})
    await columbina.sendMessage(from, {
      text: [
        '╔━◈『 *ADMIN INTERNO* 』◈',
        '┃',
        `┃ 🛡️ @${mentionJid.split('@')[0]} foi autorizado.`,
        '┃',
        '┃ Poderá usar comandos administrativos',
        '┃ do bot sem ser admin do grupo.',
        '┗━◈'
      ].join('\n'),
      mentions: [mentionJid]
    }, { quoted: info })
  }
}
