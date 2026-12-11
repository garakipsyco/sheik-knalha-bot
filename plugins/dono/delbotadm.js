'use strict'

const { removeBotAdmin } = require('../../database/db.js')
const {
  usuarioEhDono,
  obterAlvo,
  idsRelacionados
} = require('./_botadmHelper.cjs')

module.exports = {
  name: 'delbotadm',
  description: 'Remove a permissão administrativa interna do bot neste grupo',
  category: 'dono',
  aliases: ['removebotadm', 'botadmdel'],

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
      return reply('❌ Apenas o dono do bot pode remover administrador interno!')
    }

    const target = obterAlvo({ info, args })
    if (!target) return reply('❗ Use: !delbotadm @usuario')

    const ids = idsRelacionados(target, groupMembers)
    let removidos = 0

    for (const id of ids) {
      const result = removeBotAdmin(from, id)
      removidos += Number(result?.changes || 0)
    }

    const mentionJid =
      ids.find(id => id.endsWith('@s.whatsapp.net')) ||
      ids.find(id => id.endsWith('@lid')) ||
      target

    await reagir(removidos ? '✅' : 'ℹ️').catch(() => {})
    await columbina.sendMessage(from, {
      text: removidos
        ? `✅ @${mentionJid.split('@')[0]} não é mais administrador interno do bot neste grupo.`
        : `ℹ️ @${mentionJid.split('@')[0]} não estava na lista de administradores internos.`,
      mentions: [mentionJid]
    }, { quoted: info })
  }
}
