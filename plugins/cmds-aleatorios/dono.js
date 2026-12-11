const fs = require('fs')

module.exports = {
  name: 'dono',
  description: 'Mostra informações do dono do bot',
  category: 'cmds-aleatorios',
  aliases: ['criador', 'owner', 'creator'],
  async execute({ columbina, from, info, reply, config }) {
    const nome   = config.NomeDoDono || 'Dono'
    const numero = String(config.NumeroDoDono || '').replace(/\D/g, '')
    const donoJid = numero ? `${numero}@s.whatsapp.net` : null

    const texto = numero ? [
      `╔━◈『 *DONO DO BOT* 』◈`,
      `┃`,
      `┃ 𝄞 *Nome   »* *@${numero}*`,
      `┃ 𝄞 *Número »* +${numero}`,
      `┃ 𝄞 *Bot    »* ${config.NomeDoBot || 'Sheik Knalha'}`,
      `┗━◈`,
    ].join('\n') : `Responsável do bot ainda não configurado. Execute !config dono (configuração pelo WhatsApp).`

    // Tenta mp4, depois gif, depois só texto
    const mp4Path = './arquivos/video/dono.mp4'
    const gifPath = './arquivos/video/dono.gif'
    const mediaPath = fs.existsSync(mp4Path) ? mp4Path : fs.existsSync(gifPath) ? gifPath : null

    try {
      if (mediaPath) {
        await columbina.sendMessage(from, {
          video: fs.readFileSync(mediaPath),
          caption: texto,
          mimetype: 'video/mp4',
          gifPlayback: true,
          mentions: donoJid ? [donoJid] : []
        }, { quoted: info })
      } else {
        await columbina.sendMessage(from, {
        text: texto,
        mentions: donoJid ? [donoJid] : []
      }, { quoted: info })
      }
    } catch {
      await columbina.sendMessage(from, {
        text: texto,
        mentions: donoJid ? [donoJid] : []
      }, { quoted: info })
    }
  }
}
