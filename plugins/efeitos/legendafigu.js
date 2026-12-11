module.exports = {
  name: 'legendafigu',
  description: 'Adiciona legenda em imagem/gif/vídeo e retorna figurinha',
  category: 'efeitos',
  aliases: ['legenda', 'legendasticker', 'caption'],
  async execute({ columbina, from, info, q, reply, reagir }) {
    // Verifica se tem texto
    if (!q) return reply([
      `╔━◈『 *LEGENDA FIGURINHA* 』◈`,
      `┃`,
      `┃ 𝄞 Responda uma imagem, gif ou vídeo`,
      `┃ 𝄞 com o texto desejado!`,
      `┃ 𝄞 Ex: !legendafigu kkkk é mentira`,
      `┗━◈`,
    ].join('\n'))

    // Pega a mensagem citada
    const quoted = info.message?.extendedTextMessage?.contextInfo?.quotedMessage
    if (!quoted) return reply('❌ Responda uma *imagem*, *gif* ou *vídeo* com o comando!')

    await reagir('⏳')

    try {
      // Detecta o tipo de mídia citada
      const mediaTypes = ['imageMessage', 'videoMessage', 'stickerMessage', 'documentMessage']
      const mediaType  = mediaTypes.find(t => quoted[t])
      if (!mediaType) return reply('❌ Tipo de mídia não suportado! Use imagem, gif ou vídeo.')

      // Baixa a mídia da mensagem citada
      const quotedMsg = {
        key: info.message.extendedTextMessage.contextInfo.stanzaId
          ? { ...info.key, id: info.message.extendedTextMessage.contextInfo.stanzaId }
          : info.key,
        message: quoted,
      }

      const stream     = await columbina.downloadMediaMessage(quotedMsg)
      const chunks     = []
      for await (const chunk of stream) chunks.push(chunk)
      const mediaBuffer = Buffer.concat(chunks)
      const mimeType    = quoted[mediaType]?.mimetype || 'image/jpeg'
      const base64      = `data:${mimeType};base64,${mediaBuffer.toString('base64')}`

      // Chama a API
      const apiRes = await fetch('https://zone.api.br/api/canvas/legendafigu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64, text: q }),
      })

      const data = await apiRes.json()

      if (!data.status || !data.result?.image) {
        return reply('❌ A API não retornou a figurinha. Tente novamente!')
      }

      // Baixa o webp retornado
      const imgRes    = await fetch(data.result.image)
      const imgBuffer = Buffer.from(await imgRes.arrayBuffer())

      // Envia como figurinha
      await columbina.sendMessage(from, {
        sticker: imgBuffer,
        mimetype: 'image/webp',
      }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro ao gerar a figurinha: ${err.message}`)
    }
  }
}
