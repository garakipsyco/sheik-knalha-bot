const { randomItem } = require('../../arquivos/js/exports.js')

const tapas = [
  'deu um tapa de luva!',
  'aplicou um tapa olímpico!',
  'deu um tapa seco na nuca!',
  'mandou um tapa com força total!',
  'aplicou um tapa educado mas firme!',
  'deu um tapa de misericórdia!',
]

module.exports = {
  name: 'tapa',
  description: 'Dá um tapa em alguém',
  category: 'resenha',
  aliases: ['slap', 'socar'],
  async execute({ columbina, from, info, args, reply, sender }) {
    const quotedCtx = info.message?.extendedTextMessage?.contextInfo
    let target = quotedCtx?.participant || quotedCtx?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) return reply('❗ Marque alguém para tapear!')

    const senderNum = sender.split('@')[0]
    const targetNum = target.split('@')[0]
    const acao = randomItem(tapas)

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *TAPA!* 』◈`,
        `┃`,
        `┃ 👋 *@${senderNum}* ${acao}`,
        `┃ 𝄞 *Vítima »* @${targetNum}`,
        `┃ 𝄞 *Efeito »* devastador! 💥`,
        `┗━◈`,
      ].join('\n'),
      mentions: [sender, target]
    }, { quoted: info })
  }
}
