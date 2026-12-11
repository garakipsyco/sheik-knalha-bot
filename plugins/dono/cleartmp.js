const fs = require('fs')
const path = require('path')

module.exports = {
  name: 'cleartmp',
  description: 'Limpa a pasta temp',
  category: 'dono',
  aliases: ['limpartmp'],
  async execute({ reply, reagir, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono!')
    try {
      const tempDir = './temp'
      if (fs.existsSync(tempDir)) {
        const files = fs.readdirSync(tempDir)
        let count = 0
        for (const file of files) {
          try { fs.unlinkSync(path.join(tempDir, file)); count++ } catch {}
        }
        await reagir('✅')
        reply([
          `╔━◈『 *TEMP LIMPO* 』◈`,
          `┃`,
          `┃ 𝄞 *Arquivos removidos »* ${count}`,
          `┗━◈`,
        ].join('\n'))
      } else {
        reply([
          `╔━◈『 *TEMP* 』◈`,
          `┃`,
          `┃ 𝄞 A pasta temp já está vazia!`,
          `┗━◈`,
        ].join('\n'))
      }
    } catch (e) {
      await reagir('❌')
      reply(`❌ Erro: ${e.message}`)
    }
  }
}
