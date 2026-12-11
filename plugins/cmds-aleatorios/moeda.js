'use strict'

module.exports = {
  name: 'moeda',
  description: 'Joga uma moeda — cara ou coroa em vídeo 3D',
  category: 'cmds-aleatorios',
  aliases: ['caraoucoroa', 'coin', 'flip'],
  async execute({ columbina, from, info, reply, reagir }) {
    await reagir('🪙')

    let data
    try {
      const res = await fetch('https://zone.api.br/api/canvas/moeda')
      data = await res.json()
    } catch (e) {
      return reply('❌ Erro ao conectar com a API. Tente novamente.')
    }

    if (!data?.status || !data?.result?.download) {
      return reply(`❌ Erro na API: ${data?.msg || data?.error || 'resposta inválida'}`)
    }

    const resultado = data.result.resultado || '???'
    const emoji = resultado.toLowerCase() === 'cara' ? '😎' : '👑'

    const caption = [
      `╔━◈『 *CARA OU COROA* 』◈`,
      `┃`,
      `┃ ${emoji} *Resultado »* ${resultado}!`,
      `┗━◈`,
    ].join('\n')

    try {
      const vidRes = await fetch(data.result.download)
      const buffer = Buffer.from(await vidRes.arrayBuffer())
      await columbina.sendMessage(from, {
        video: buffer,
        caption,
        gifPlayback: true
      }, { quoted: info })
    } catch (e) {
      return reply(caption + `\n\n❌ Erro ao baixar o vídeo.`)
    }
  }
}
