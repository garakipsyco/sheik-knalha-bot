const axios = require('axios')

module.exports = {
  name: 'preso',
  description: 'Coloca alguém na cadeia',
  category: 'resenha',
  aliases: ['jail', 'cadeia', 'prender'],
  async execute({ columbina, from, info, args, reply, reagir, sender }) {
    const ctx = info.message?.extendedTextMessage?.contextInfo
    let target = ctx?.participant || ctx?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) target = sender

    await reagir('⏳')
    try {
      const ppUrl = await columbina.profilePictureUrl(target, 'image').catch(() => null)
      if (!ppUrl) {
        await reagir('❌')
        return reply('❌ Não consegui obter a foto de perfil!')
      }
      const apiUrl = `https://api.popcat.xyz/jail?image=${encodeURIComponent(ppUrl)}`
      const res = await axios.get(apiUrl, { responseType: 'arraybuffer', timeout: 15000 })
      await reagir('✅')
      await columbina.sendMessage(from, {
        image: Buffer.from(res.data),
        caption: [
          `╔━◈『 *PRESO* 』◈`,
          `┃`,
          `┃ 🔒 @${target.split('@')[0]} foi para a cadeia!`,
          `┗━◈`,
        ].join('\n'),
        mentions: [target]
      }, { quoted: info })
    } catch (e) {
      await reagir('❌')
      reply(`❌ Erro: ${e.message}`)
    }
  }
}
