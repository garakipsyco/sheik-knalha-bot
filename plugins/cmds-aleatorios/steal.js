const fs = require('fs')
const webp = require('node-webpmux')

let downloadContentFromMessage
const _baileysReady = import('@systemzero/baileys').then(m => { downloadContentFromMessage = m.downloadContentFromMessage })

module.exports = {
  name: 'steal',
  aliases: ['rouba', 'rb', 'roubar'],
  description: 'Rouba uma figurinha marcada e adiciona metadados',
  category: 'cmds-aleatorios',

  async execute({ sock, from, info, args, pushname, config, reagir }) {
    try {
      const quoted =
        info?.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
        info?.message?.message?.extendedTextMessage?.contextInfo?.quotedMessage

      const stickerMsg = quoted?.stickerMessage

      if (!stickerMsg) {
        return sock.sendMessage(from, { text: '❌ Marque uma figurinha para roubar.' }, { quoted: info })
      }

      await reagir('⏳')

      const botName = config?.NomeDoBot || 'Sheik Knalha'

      let packName   = `📍 Figurinha de ${pushname}`
      let authorName = `🤖 ${botName}`

      if (args?.length) {
        const text = args.join(' ')
        if (text.includes('|')) {
          const [p, a] = text.split('|')
          packName   = p?.trim() || packName
          authorName = a?.trim() || authorName
        } else if (text.includes('/')) {
          const [p, a] = text.split('/')
          packName   = p?.trim() || packName
          authorName = a?.trim() || authorName
        } else {
          packName = text
        }
      }

      packName   = packName.slice(0, 70)
      authorName = authorName.slice(0, 30)

      let stream
      let buffer   = Buffer.alloc(0)
      let attempts = 3

      await _baileysReady
      while (attempts > 0) {
        try {
          stream = await downloadContentFromMessage(stickerMsg, 'sticker')
          break
        } catch (e) {
          attempts--
          if (attempts === 0) throw e
          await new Promise(r => setTimeout(r, 800))
        }
      }

      for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk])
      }

      if (!buffer || buffer.length === 0) throw new Error('BUFFER_VAZIO')

      if (!fs.existsSync('./temp')) fs.mkdirSync('./temp')

      const timestamp = Date.now()
      const tempPath  = `./temp/steal_${timestamp}.webp`
      const outPath   = `./temp/steal_out_${timestamp}.webp`

      fs.writeFileSync(tempPath, buffer)

      try {
        const img = new webp.Image()
        await img.load(tempPath)

        const exifData = {
          'sticker-pack-id':        `pack-${timestamp}`,
          'sticker-pack-name':      packName,
          'sticker-pack-publisher': authorName,
          emojis: ['🙂']
        }

        const exif = Buffer.from(JSON.stringify(exifData), 'utf8')

        try {
          img.exif = exif
          await img.save(outPath)
        } catch {
          fs.copyFileSync(tempPath, outPath)
        }

        const finalBuffer = fs.readFileSync(outPath)
        if (!finalBuffer || finalBuffer.length === 0) throw new Error('FIGURINHA_INVALIDA')

        await sock.sendMessage(from, { sticker: finalBuffer }, { quoted: info })
        await reagir('✅')
      } finally {
        try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath) } catch {}
        try { if (fs.existsSync(outPath))  fs.unlinkSync(outPath)  } catch {}
      }

    } catch (err) {
      await reagir('❌')
      await sock.sendMessage(from, { text: '❌ Falha ao roubar figurinha (rede ou mídia indisponível).' }, { quoted: info })
    }
  }
}
