const axios = require('axios')
const { resolverJidNoGrupo, numeroDoJid } = require('../_utils/participantes.js')

module.exports = {
  name: 'wanted',
  description: 'Gera um cartaz de procurado',
  category: 'resenha',
  aliases: ['procurado'],
  async execute({ columbina, from, info, args, reply, reagir, sender, groupMembers }) {
    const ctx = info.message?.extendedTextMessage?.contextInfo
    let target = ctx?.participant || ctx?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) target = sender
    target = resolverJidNoGrupo(target, groupMembers) || target

    await reagir('⏳')
    try {
      const ppUrl = await columbina.profilePictureUrl(target, 'image').catch(() => null)
      if (!ppUrl) {
        await reagir('❌')
        return reply('❌ Não consegui obter a foto de perfil!')
      }
      const num = numeroDoJid(target)
      const apiUrl = `https://api.popcat.xyz/wanted?image=${encodeURIComponent(ppUrl)}`
      const res = await axios.get(apiUrl, { responseType: 'arraybuffer', timeout: 15000 })
      await reagir('✅')
      await columbina.sendMessage(from, {
        image: Buffer.from(res.data),
        caption: `🔫 *PROCURADO!*\nMembro: @${num}`,
        mentions: [target]
      }, { quoted: info })
    } catch (e) {
      await reagir('❌')
      reply(`❌ Erro: ${e.message}`)
    }
  }
}
