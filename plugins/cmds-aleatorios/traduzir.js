const axios = require('axios')

module.exports = {
  name: 'traduzir',
  description: 'Traduz um texto para outro idioma',
  category: 'cmds-aleatorios',
  aliases: ['translate', 'tr'],
  async execute({ info, q, args, reply, reagir }) {
    const ctx = info.message?.extendedTextMessage?.contextInfo
    const lang = args[0] || 'pt'
    let texto = q.slice(lang.length).trim()

    if (!texto && ctx?.quotedMessage) {
      texto = ctx.quotedMessage?.conversation ||
              ctx.quotedMessage?.extendedTextMessage?.text ||
              ctx.quotedMessage?.imageMessage?.caption || ''
    }

    if (!texto) return reply([
      `╔━◈『 *TRADUZIR* 』◈`,
      `┃`,
      `┃ 𝄞 *Uso:* !traduzir <idioma> <texto>`,
      `┃ 𝄞 Ou responda uma mensagem com:`,
      `┃ 𝄞 !traduzir <idioma>`,
      `┃`,
      `┃ 𝄞 *Idiomas:* en, es, fr, de, ja, it, pt`,
      `┗━◈`,
    ].join('\n'))

    await reagir('⏳')
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=auto|${lang}`
      const res = await axios.get(url, { timeout: 12000 })
      const traducao = res.data?.responseData?.translatedText
      if (!traducao) throw new Error('Sem resposta')
      await reagir('✅')
      reply([
        `╔━◈『 *TRADUÇÃO* 』◈`,
        `┃`,
        `┃ 𝄞 *Idioma »* ${lang.toUpperCase()}`,
        `┃`,
        `┃ ${traducao}`,
        `┗━◈`,
      ].join('\n'))
    } catch (e) {
      await reagir('❌')
      reply(`❌ Erro ao traduzir: ${e.message}`)
    }
  }
}
