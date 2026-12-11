const axios = require('axios')
const { createAttp } = require('../../arquivos/js/stickerText.js')
const {
  tedAttp,
  mediaBufferFromResponse,
  isEnabled: tedEnabled,
} = require('../../arquivos/js/tedApi.js')

module.exports = {
  name: 'attp',
  description: 'Cria figurinha animada com texto RGB arco-íris',
  category: 'midias',
  aliases: ['textoanimado', 'lattp'],
  async execute({ columbina, from, info, q, reply, reagir }) {
    if (!q) return reply('❗ Informe o texto!\nEx: !attp Olá mundo')
    await reagir('⏳')

    let buffer = null

    // ── Tentativa 1: API do TED ────────────────────────────
    if (tedEnabled()) {
      try {
        const data = await tedAttp(q)
        buffer = await mediaBufferFromResponse(data, [
          'resultado',
          'result',
          'url',
          'image',
          'link',
          'gif',
          'arquivo',
        ], 16 * 1024 * 1024)
      } catch {}
    }

    // ── Tentativa 2: gerador local (ffmpeg + sharp) ───────
    if (!buffer) {
      try {
        buffer = await createAttp(q)
      } catch {}
    }

    // ── Tentativa 3: lolhuman (último fallback) ───────────
    if (!buffer) {
      try {
        const url = `https://api.lolhuman.xyz/api/attp?apikey=apikey&text=${encodeURIComponent(q)}`
        const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000 })
        buffer = Buffer.from(res.data)
      } catch {}
    }

    if (!buffer) {
      await reagir('❌')
      return reply('❌ Não consegui gerar a figurinha animada. Tente novamente mais tarde.')
    }

    await reagir('✅')
    await columbina.sendMessage(from, { sticker: buffer }, { quoted: info })
  }
}
