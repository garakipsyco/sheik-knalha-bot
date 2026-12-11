module.exports = {
  name: 'neymar',
  description: 'Gera meme do Neymar com placa personalizada',
  category: 'efeitos',
  aliases: ['placa', 'neymarplaca'],
  async execute({ columbina, from, info, q, reply, reagir }) {
    if (!q) return reply([
      `╔━◈『 *NEYMAR PLACA* 』◈`,
      `┃`,
      `┃ 𝄞 Envie um texto para a placa!`,
      `┃ 𝄞 Ex: !neymar Fulano é gay`,
      `┗━◈`,
    ].join('\n'))

    await reagir('⏳')

    try {
      const params = new URLSearchParams({ texto: q })
      const apiRes = await fetch(`https://zone.api.br/v1/placas/neymar-placa?${params}`)
      const data   = await apiRes.json()

      if (!data.status || !data.imagem) {
        return reply('❌ A API não retornou a imagem. Tente novamente!')
      }

      const imgRes    = await fetch(data.imagem)
      const imgBuffer = Buffer.from(await imgRes.arrayBuffer())

      await columbina.sendMessage(from, {
        image: imgBuffer,
        caption: `╔━◈『 *NEYMAR PLACA* 』◈\n┃\n┃ 𝄞 *Texto »* ${q}\n┗━◈`,
        mimetype: 'image/png',
      }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro ao gerar a imagem: ${err.message}`)
    }
  }
}
