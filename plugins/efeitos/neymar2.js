'use strict'

const axios = require('axios')

const API_URL = 'https://zone.api.br/v1/placas/neymar-placa2'

module.exports = {
  name: 'neymar2',
  description: 'Gera meme do Neymar segurando uma placa com texto personalizado',
  category: 'efeitos',
  aliases: ['neymarplaca2', 'placaneymar2'],

  async execute({
    columbina,
    from,
    info,
    args = [],
    q,
    reply,
    reagir,
    prefix = '!',
    command = 'neymar2'
  }) {
    const entrada = String(q || args.join(' ') || '').trim()

    if (!entrada) {
      return reply(
        `📝 Envie o texto da placa.\n\n` +
        `Exemplo:\n` +
        `*${prefix}${command} Olá, como você está?*\n\n` +
        `Com cor opcional:\n` +
        `*${prefix}${command} Olá, como você está? | red*`
      )
    }

    const partes = entrada.split('|').map(v => v.trim())
    const texto = partes[0]
    const cor = partes[1] || ''

    if (!texto) {
      return reply('❌ O texto da placa não pode ficar vazio.')
    }

    if (texto.length > 300) {
      return reply('❌ O texto é muito grande. Use no máximo 300 caracteres.')
    }

    await reagir('⏳').catch(() => {})

    try {
      const params = new URLSearchParams({ texto })

      if (cor) {
        params.set('cor', cor)
      }

      const url = `${API_URL}?${params.toString()}`

      const response = await axios.get(url, {
        timeout: 30000,
        validateStatus: () => true
      })

      const data = response.data

      if (
        response.status < 200 ||
        response.status >= 300 ||
        !data?.status ||
        !data?.imagem
      ) {
        throw new Error(
          data?.msg ||
          data?.mensagem ||
          data?.message ||
          `API respondeu HTTP ${response.status}`
        )
      }

      const imageResponse = await axios.get(data.imagem, {
        responseType: 'arraybuffer',
        timeout: 30000,
        maxContentLength: 20 * 1024 * 1024
      })

      const buffer = Buffer.from(imageResponse.data)

      if (!buffer.length) {
        throw new Error('A API retornou uma imagem vazia.')
      }

      await reagir('✅').catch(() => {})

      return await columbina.sendMessage(
        from,
        {
          image: buffer,
          mimetype: 'image/png',
          caption:
            `╔━◈『 *NEYMAR PLACA 2* 』◈\n` +
            `┃\n` +
            `┃ 📝 *Texto »* ${texto}\n` +
            (cor ? `┃ 🎨 *Cor »* ${cor}\n` : '') +
            `┗━◈`
        },
        { quoted: info }
      )
    } catch (err) {
      const detalhe =
        err?.response?.data?.msg ||
        err?.response?.data?.mensagem ||
        err?.response?.data?.message ||
        err?.message ||
        'erro desconhecido'

      console.error('[NEYMAR2][ZONE]', detalhe)

      await reagir('❌').catch(() => {})

      return reply(
        `❌ Não consegui gerar a placa do Neymar.\n` +
        `Motivo: ${String(detalhe).slice(0, 180)}`
      )
    }
  }
}
