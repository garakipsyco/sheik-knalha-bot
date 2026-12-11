const axios = require('axios')
const { ButtonV2 } = require('@systemzero/baileys/lib/MB.cjs')

const API_URL = 'https://zone.api.br/api/V2/instagram'
const API_KEY = process.env.INSTAGRAM_API_KEY || 'garakigg'

function cortarTexto(texto, limite = 90) {
  const valor = String(texto || '').replace(/\s+/g, ' ').trim()
  if (!valor) return 'Mídia do Instagram'
  return valor.length > limite ? `${valor.slice(0, limite - 3)}...` : valor
}

function mensagemErro(data) {
  return data?.error || data?.msg || 'Não consegui encontrar a mídia desse link.'
}

module.exports = {
  name: 'ig',
  description: 'Baixa áudio ou vídeo do Instagram',
  category: 'downloads',
  aliases: ['instagram', 'insta'],

  async execute({ columbina, from, info, q, prefix, config, reply, reagir }) {
    const url = (q || '').trim()

    if (!url || !/^https?:\/\/(?:www\.)?instagram\.com\//i.test(url)) {
      return reply(`Exemplo: ${prefix}ig https://www.instagram.com/reel/xxxxx/`)
    }

    await reagir('🫡')

    try {
      const { data } = await axios.get(API_URL, {
        params: { apikey: API_KEY, url },
        timeout: 30000,
      })

      if (!data?.status || !Array.isArray(data.media) || !data.media.length) {
        await reagir('❌')
        return reply(mensagemErro(data))
      }

      const autor = data.author?.name || data.author?.username || 'Instagram'
      const titulo = cortarTexto(data.caption || `Publicação de ${autor}`)
      const thumbnail =
        data.thumbnail ||
        data.cover ||
        data.thumb ||
        data.author?.pp ||
        data.author?.avatar ||
        data.author?.profile_pic_url ||
        null

      const msg = new ButtonV2(columbina)
      msg.setTitle(titulo)
      msg.setBody('✦ ݁˖ Escolha como deseja baixar esta publicação. .✦ ݁˖\n\n')
      msg.setFooter(`© ${config?.NomeDoBot || 'Sheik Knalha'}`)

      if (thumbnail) msg.setThumbnail(thumbnail)

      // O comando !ig sempre apresenta somente estas duas opções.
      msg.addButton('🎵 Baixar Áudio', `${prefix}ig2 ${url} | mp3`)
      msg.addButton('🎬 Baixar Vídeo', `${prefix}ig2 ${url} | mp4`)

      await msg.send(from, { quoted: info })
      await reagir('✅')
    } catch (e) {
      console.error('[IG ERROR]', e?.response?.data || e.message)
      await reagir('❌')
      await reply('Erro ao consultar o Instagram: ' + (e?.response?.data?.error || e?.response?.data?.msg || e.message))
    }
  },
}
