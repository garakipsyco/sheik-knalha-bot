const axios = require('axios')
const fs = require('fs')

let config = {}
try { config = JSON.parse(fs.readFileSync('./database/config.json')) } catch {}

async function resumirComGemini(texto) {
  const apiKey = config.GEMINI_API_KEY
  if (!apiKey) throw new Error('API_KEY_NOT_CONFIGURED')
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`
  const res = await axios.post(url, {
    contents: [{ parts: [{ text: `Resuma o seguinte texto em português, de forma clara e concisa:\n\n${texto}` }] }]
  }, { timeout: 30000 })
  return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Sem resposta'
}

module.exports = {
  name: 'resumir',
  description: 'Resume um texto com IA',
  category: 'inteligencia-ia',
  aliases: ['resumo', 'tldr', 'sumarizar'],
  async execute({ info, q, reply, reagir }) {
    const ctx = info.message?.extendedTextMessage?.contextInfo?.quotedMessage
    let texto = q
    if (!texto && ctx) {
      texto = ctx.conversation || ctx.extendedTextMessage?.text || ''
    }
    if (!texto) return reply('❗ Informe ou responda um texto para resumir!')
    if (texto.length < 50) return reply('❗ Texto muito curto para resumir!')

    await reagir('⏳')
    try {
      const resumo = await resumirComGemini(texto)
      await reagir('✅')
      reply([
        `╔━◈『 *RESUMO* 』◈`,
        `┃`,
        ...resumo.split('\n').map(l => `┃ ${l}`),
        `┗━◈`,
      ].join('\n'))
    } catch (e) {
      await reagir('❌')
      if (e.message === 'API_KEY_NOT_CONFIGURED') {
        reply('❌ Configure GEMINI_API_KEY no database/config.json')
      } else {
        reply(`❌ Erro: ${e.message}`)
      }
    }
  }
}
