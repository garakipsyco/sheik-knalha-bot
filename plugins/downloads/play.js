'use strict'
const { ButtonV2 } = require('@systemzero/baileys/lib/MB.cjs')

module.exports = {
  name: 'play',
  description: 'Busca uma música/vídeo no YouTube e mostra botões de download',
  category: 'downloads',
  aliases: ['musica', 'song', 'yt'],

  async execute({ columbina, from, info, q, prefix, config, reply, reagir, fetchJson }) {
    if (!q) return reply(`Exemplo: ${prefix}play Vale do Silício`)
    await reagir('🫡')

    try {
      const data = await fetchJson('https://zone.api.br/api/ytsearch', {
        params: { text: q }
      })

      if (data?.status !== 'sucesso' || !data?.resultados?.length) {
        await reagir('❌')
        return reply('Nenhum resultado encontrado.')
      }

      const video = data.resultados[0]
      const titulo = String(video.title || q)
        .replace(/\|/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 150)

      const msg = new ButtonV2(columbina)
      msg.setTitle(video.title)
      msg.setBody('✦ ݁˖ Selecione o formato desejado. .✦ ݁˖\n\n')
      msg.setFooter(`© ${config.NomeDoBot || 'Sheik Knalha'}`)
      msg.setThumbnail(video.thumbnail)

      msg.addButton('Baixar Áudio', `${prefix}gyt ${video.youtube_url} | mp3 | 128 | ${titulo}`)
      msg.addButton('Baixar Vídeo', `${prefix}gyt ${video.youtube_url} | mp4 | 360 | ${titulo}`)

      await msg.send(from, { quoted: info })
      await reagir('✅')
    } catch (e) {
      console.error('[PLAY ERROR]', e.message)
      await reagir('❌')
      await reply('Erro ao buscar: ' + e.message)
    }
  }
}
