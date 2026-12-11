const axios = require('axios')

module.exports = {
  name: 'pin',
  description: 'Busca mídias no Pinterest por termo',
  category: 'downloads',
  aliases: ['pinterest'],

  async execute({ q, prefix, from, info, reply, reagir, columbina }) {
    if (!q) {
      return reply([
        '╔━᳀『 ᴘɪɴᴛᴇʀᴇsᴛ 』═᳀',
        `⌬ Use: *${prefix}pin <termo>*`,
        `⌬ Ex: *${prefix}pin gatos*`,
        `⌬ Ex: *${prefix}pin gatos |6|vídeo*`,
        `⌬ Ex: *${prefix}pin gatos |imagem*`,
        '⌬ Manda até 10 mídias em álbum',
        '╚═━═━═━═━═━═━═━═᳀',
      ].join('\n'))
    }

    await reagir('🔎')

    try {
      const partes = q.split('|').map(p => p.trim()).filter(Boolean)
      const query = partes.shift()

      let limit = 6
      let tipo = 'image'

      for (const p of partes) {
        if (/^\d+$/.test(p)) {
          limit = Math.max(1, Math.min(10, parseInt(p, 10)))
        } else if (/^v[ií]deos?$/i.test(p)) {
          tipo = 'video'
        } else if (/^(imagens?|imagem|fotos?|image)$/i.test(p)) {
          tipo = 'image'
        }
      }

      if (!query) return reply(`Uso: ${prefix}pin <termo> |qtd|tipo`)

      const { data } = await axios.get('https://zone.api.br/api/v3/pinterest', {
        params: { q: query, type: tipo, limit, ia: true },
        timeout: 180000,
      })

      const results = Array.isArray(data?.results) ? data.results : []
      if (!data?.status || !results.length) {
        await reagir('❌')
        return reply('Nenhum resultado encontrado para esse termo.')
      }

      const albumMessage = results
        .filter(item => item.media_url)
        .slice(0, limit)
        .map(item => item.type === 'video'
          ? { video: { url: item.media_url }, mimetype: 'video/mp4' }
          : { image: { url: item.media_url }, mimetype: 'image/jpeg' }
        )

      if (!albumMessage.length) {
        await reagir('❌')
        return reply('Não foi possível carregar nenhuma mídia.')
      }

      await columbina.sendMessage(from, { albumMessage }, { quoted: info })
      await reagir('✅')
    } catch (e) {
      console.error('[pin]', e.message)
      await reagir('❌')
      reply('Erro ao buscar no Pinterest: ' + e.message)
    }
  },
}
