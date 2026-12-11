const axios = require('axios')
const fs = require('fs')

let config = {}
try { config = JSON.parse(fs.readFileSync('./database/config.json')) } catch {}

module.exports = {
  name: 'corrigir',
  description: 'Corrige erros de gramática com IA',
  category: 'inteligencia-ia',
  aliases: ['corrigirtexto', 'grammar'],
  async execute({ info, q, reply, reagir }) {
    const ctx = info.message?.extendedTextMessage?.contextInfo?.quotedMessage
    let texto = q
    if (!texto && ctx) {
      texto = ctx.conversation || ctx.extendedTextMessage?.text || ''
    }
    if (!texto) return reply('❗ Informe ou responda um texto para corrigir!')

    const apiKey = config.GEMINI_API_KEY
    if (!apiKey) return reply('❌ Configure GEMINI_API_KEY no database/config.json')

    await reagir('⏳')
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`
      const res = await axios.post(url, {
        contents: [{ parts: [{ text: `Corrija os erros gramaticais e ortográficos do seguinte texto em português, mantendo o mesmo sentido. Retorne apenas o texto corrigido:\n\n${texto}` }] }]
      }, { timeout: 30000 })
      const corrigido = res.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Sem resposta'
      await reagir('✅')
      reply([
        `╔━◈『 *TEXTO CORRIGIDO* 』◈`,
        `┃`,
        ...corrigido.split('\n').map(l => `┃ ${l}`),
        `┗━◈`,
      ].join('\n'))
    } catch (e) {
      await reagir('❌')
      reply(`❌ Erro: ${e.message}`)
    }
  }
}
