const axios = require('axios')
const fs = require('fs')

let config = {}
try { config = JSON.parse(fs.readFileSync('./database/config.json')) } catch {}

async function perguntarGemini(prompt) {
  const apiKey = config.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY não configurada')
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`
  const res = await axios.post(url, {
    contents: [{ parts: [{ text: prompt }] }]
  }, { timeout: 30000 })
  return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Sem resposta'
}

module.exports = {
  name: 'ia',
  description: 'Conversa com IA (Gemini)',
  category: 'inteligencia-ia',
  aliases: ['gpt', 'gemini', 'bot', 'cleiton', 'ai'],
  async execute({ info, q, reply, reagir }) {
    const ctx = info.message?.extendedTextMessage?.contextInfo?.quotedMessage
    let pergunta = q
    if (!pergunta && ctx) {
      pergunta = ctx.conversation || ctx.extendedTextMessage?.text || ''
    }
    if (!pergunta) return reply([
      `╔━◈『 *IA GEMINI* 』◈`,
      `┃`,
      `┃ 𝄞 *Uso »* !ia <pergunta>`,
      `┃ 𝄞 *Ex  »* !ia Qual a capital do Brasil?`,
      `┗━◈`,
    ].join('\n'))

    await reagir('🤔')
    try {
      const resposta = await perguntarGemini(pergunta)
      await reagir('✅')
      reply([
        `╔━◈『 *IA GEMINI* 』◈`,
        `┃`,
        ...resposta.split('\n').map(l => `┃ ${l}`),
        `┗━◈`,
      ].join('\n'))
    } catch (e) {
      await reagir('❌')
      if (e.message.includes('não configurada')) {
        reply([
          `╔━◈『 *IA GEMINI* 』◈`,
          `┃`,
          `┃ ❌ Chave da API não configurada!`,
          `┃ 𝄞 Adicione *GEMINI_API_KEY* no config.json`,
          `┃ 𝄞 Obtenha em: makersuite.google.com`,
          `┗━◈`,
        ].join('\n'))
      } else {
        reply(`❌ Erro ao consultar IA: ${e.message}`)
      }
    }
  }
}
