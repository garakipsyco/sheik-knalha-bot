const axios = require('axios')

module.exports = {
  name: 'imagem',
  description: 'Gera uma imagem com IA a partir de um prompt',
  category: 'inteligencia-ia',
  aliases: ['gerarimagem', 'imagine', 'img'],
  async execute({ columbina, from, info, q, reply, reagir }) {
    if (!q) return reply([
      `╔━◈『 *IMAGEM COM IA* 』◈`,
      `┃`,
      `┃ 𝄞 *Uso »* !imagem <descrição>`,
      `┃ 𝄞 *Ex  »* !imagem gato fofo na lua`,
      `┗━◈`,
    ].join('\n'))

    await reagir('⏳')
    try {
      const prompt = encodeURIComponent(q)
      const url = `https://image.pollinations.ai/prompt/${prompt}?width=512&height=512&nologo=true`
      const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 45000 })
      await reagir('✅')
      await columbina.sendMessage(from, {
        image: Buffer.from(res.data),
        caption: [
          `╔━◈『 *IMAGEM COM IA* 』◈`,
          `┃`,
          `┃ 🎨 Gerada com sucesso!`,
          `┃ 𝄞 *Prompt »* ${q.length > 60 ? q.slice(0, 60) + '…' : q}`,
          `┗━◈`,
        ].join('\n')
      }, { quoted: info })
    } catch (e) {
      await reagir('❌')
      reply(`❌ Não consegui gerar a imagem: ${e.message}`)
    }
  }
}
