const axios = require('axios')
const {
  tedTextoFala,
  mediaBufferFromResponse,
  isEnabled: tedEnabled,
} = require('../../arquivos/js/tedApi.js')

module.exports = {
  name: 'voz',
  description: 'Converte texto em voz (TTS)',
  category: 'cmds-aleatorios',
  aliases: ['tts', 'falar', 'textovoz'],
  async execute({ columbina, from, info, q, reply, reagir }) {
    const ctx = info.message?.extendedTextMessage?.contextInfo?.quotedMessage
    let texto = q
    if (!texto && ctx) {
      texto = ctx.conversation || ctx.extendedTextMessage?.text || ''
    }
    if (!texto) return reply('❗ Informe o texto!\nEx: !voz Olá mundo')
    if (texto.length > 300) return reply('❌ Texto muito longo! Máximo 300 caracteres.')

    await reagir('⏳')

    let audioBuffer = null

    // ── Tentativa 1: API do TED ───────────────────────────
    if (tedEnabled()) {
      try {
        const data = await tedTextoFala(texto, 'pt')
        audioBuffer = await mediaBufferFromResponse(data, [
          'resultado',
          'result',
          'url',
          'audio',
          'arquivo',
        ], 16 * 1024 * 1024)
      } catch {}
    }

    // ── Tentativa 2: guttenberg TTS (fallback) ────────────
    if (!audioBuffer) {
      try {
        const url = `https://api.guttenberg.net/tts?text=${encodeURIComponent(texto)}&lang=pt`
        const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 20000 })
        audioBuffer = Buffer.from(res.data)
      } catch {}
    }

    if (!audioBuffer) {
      await reagir('❌')
      return reply('❌ Não consegui gerar o áudio. Tente novamente mais tarde.')
    }

    await reagir('✅')
    await columbina.sendMessage(from, {
      audio: audioBuffer,
      mimetype: 'audio/mpeg',
      ptt: true
    }, { quoted: info })
  }
}
