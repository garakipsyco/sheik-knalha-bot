const { topActivity } = require('../../database/db.js')
const { getWarningCount } = require('../../database/db.js')
const {
  encontrarMembro,
  jidsRelacionados,
  mesmoParticipante,
  numeroDoJid,
  resolverJidNoGrupo,
  resolverNomeParticipante
} = require('../_utils/participantes.js')

module.exports = {
  name: 'perfil',
  description: 'Mostra o perfil de um membro',
  category: 'cmds-aleatorios',
  aliases: ['profile', 'perfilcard', 'eu'],
  async execute({ columbina, from, info, args, reply, isGroup, sender, pushname, groupMembers }) {
    const quoted = info.message?.extendedTextMessage?.contextInfo
    let target = quoted?.participant || quoted?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) target = sender

    const targetOriginal = target
    target = resolverJidNoGrupo(target, groupMembers) || target
    const num = numeroDoJid(target)
    const membro = encontrarMembro(targetOriginal, groupMembers)
    let nome = await resolverNomeParticipante({
      sock: columbina,
      participante: targetOriginal,
      membro,
      jid: target,
      membros: groupMembers
    })
    if (nome === 'Novo membro' && mesmoParticipante(targetOriginal, sender, groupMembers)) nome = pushname

    const msgs = isGroup
      ? (() => {
          const rows = topActivity(from, 100)
          return rows.find(r => mesmoParticipante(r.user_id, targetOriginal, groupMembers))?.messages || 0
        })()
      : 0

    const warns = isGroup ? Math.max(...jidsRelacionados(targetOriginal, groupMembers).map(id => getWarningCount(from, id)), 0) : 0

    let ppBuffer = null
    try {
      const ppUrl = await columbina.profilePictureUrl(target, 'image')
      if (ppUrl) {
        const axios = require('axios')
        const res = await axios.get(ppUrl, { responseType: 'arraybuffer', timeout: 10000 })
        ppBuffer = Buffer.from(res.data)
      }
    } catch {}

    const linhas = [
      `╔━◈『 *PERFIL* 』◈`,
      `┃`,
      `┃ 𝄞 *Nome    »* ${nome || num}`,
      `┃ 𝄞 *Membro  »* @${num}`,
    ]

    if (isGroup) {
      linhas.push(`┃ 𝄞 *Mensagens »* ${msgs}`)
      linhas.push(`┃ 𝄞 *Advertências »* ${warns}/3`)
    }

    linhas.push(`┗━◈`)

    const texto = linhas.join('\n')

    try {
      if (ppBuffer) {
        await columbina.sendMessage(from, { image: ppBuffer, caption: texto, mentions: [target] }, { quoted: info })
      } else {
        await columbina.sendMessage(from, { text: texto, mentions: [target] }, { quoted: info })
      }
    } catch {
      await columbina.sendMessage(from, { text: texto, mentions: [target] }, { quoted: info })
    }
  }
}
