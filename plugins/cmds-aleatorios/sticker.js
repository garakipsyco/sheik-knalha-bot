const sharp = require('sharp')
const { sendVideoAsSticker2 } = require('../../arquivos/js/exif2.js')
const { attach, resolveQuoted, resolveOwn, downloadMedia } = require('../../arquivos/js/viewonce.js')

const METADATA = { packname: 'MEU BOT', author: 'Bot', categories: ['🎨'] }

module.exports = {
  name: 'sticker',
  description: 'Converte imagem ou vídeo em figurinha',
  category: 'cmds-aleatorios',
  aliases: ['figurinha', 's', 'fig'],
  async execute(args) {
    const { from, info, reply, reagir } = args
    const sock = args.columbina || args.sock

    attach(sock) // garante o cache de visus únicas (não faz nada se já estiver ativo)

    // 1) mídia citada (inclui visu única guardada no cache)  2) mídia da própria mensagem
    const quoted = resolveQuoted(info)
    const target = quoted?.status === 'ok' ? quoted : resolveOwn(info)

    if (!target) {
      if (quoted?.status === 'unavailable') {
        return reply('❌ Não consegui acessar essa mídia. Se for visualização única, o bot só consegue usar se estava online quando ela foi enviada.')
      }
      return reply('❗ Envie ou responda uma imagem/vídeo com !sticker')
    }

    await reagir('⏳')
    try {
      const buffer = await downloadMedia(sock, target)

      if (target.type === 'video') {
        await sendVideoAsSticker2(sock, from, buffer, info, METADATA)
      } else {
        const webp = await sharp(buffer).resize(512, 512, { fit: 'inside' }).webp().toBuffer()
        await sock.sendMessage(from, { sticker: webp }, { quoted: info })
      }
      await reagir('✅')
    } catch (e) {
      await reagir('❌')
      reply(`❌ Não consegui criar a figurinha: ${e.message}`)
    }
  }
}
