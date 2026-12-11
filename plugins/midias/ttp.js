const axios = require('axios')
const { createTtp } = require('../../arquivos/js/stickerText.js')
const {
  tedTtp,
  mediaBufferFromResponse,
  isEnabled: tedEnabled,
} = require('../../arquivos/js/tedApi.js')

module.exports = {
  name: 'ttp',
  description: 'Cria figurinha com texto',
  category: 'midias',
  aliases: ['textosticker', 'lttp'],
  async execute({ columbina, from, info, q, reply, reagir }) {
    if (!q) return reply('❗ Informe o texto!\nEx: !ttp Olá mundo')
    await reagir('⏳')

    let buffer = null

    // ── Tentativa 1: API do TED ────────────────────────────
    if (tedEnabled()) {
      try {
        const data = await tedTtp(q)
        buffer = await mediaBufferFromResponse(data, [
          'resultado',
          'result',
          'url',
          'image',
          'link',
          'arquivo',
        ], 16 * 1024 * 1024)
      } catch {}
    }

    // ── Tentativa 2: gerador local (sharp + SVG) ──────────
    if (!buffer) {
      try {
        buffer = await createTtp(q)
      } catch {}
    }

    // ── Tentativa 3: lolhuman (último fallback) ───────────
    if (!buffer) {
      try {
        const url = `https://api.lolhuman.xyz/api/ttp?apikey=apikey&text=${encodeURIComponent(q)}`
        const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000 })
        buffer = Buffer.from(res.data)
      } catch {}
    }

    if (!buffer) {
      await reagir('❌')
      return reply('❌ Não consegui gerar a figurinha de texto. Tente novamente mais tarde.')
    }

    await reagir('✅')
    await columbina.sendMessage(from, { sticker: buffer }, { quoted: info })
  }
}
