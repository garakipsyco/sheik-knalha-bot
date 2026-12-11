'use strict'

module.exports = {
  name: 'lembrete',
  description: 'Define um lembrete',
  category: 'cmds-aleatorios',
  aliases: ['reminder', 'remind'],
  async execute({ columbina, from, info, q, reply, reagir, sender }) {
    if (!q) return reply([
      `╔━◈『 *LEMBRETE* 』◈`,
      `┃`,
      `┃ 𝄞 *Uso »* !lembrete <minutos> <mensagem>`,
      `┃ 𝄞 *Ex  »* !lembrete 30 Tomar remédio`,
      `┃`,
      `┃ 𝄞 Máximo: 1440 min (24 horas)`,
      `┗━◈`,
    ].join('\n'))

    const [tempoStr, ...resto] = q.split(' ')
    const minutos = parseInt(tempoStr)
    const mensagem = resto.join(' ').trim()

    if (isNaN(minutos) || minutos < 1) return reply('❗ Informe os minutos corretamente!\nEx: !lembrete 30 Tomar remédio')
    if (minutos > 1440) return reply('❌ Máximo de 1440 minutos (24 horas)!')
    if (!mensagem) return reply('❗ Informe a mensagem do lembrete!')

    const num = sender.split('@')[0]
    await reagir('✅')
    reply([
      `╔━◈『 *LEMBRETE DEFINIDO* 』◈`,
      `┃`,
      `┃ ⏰ *Mensagem »* ${mensagem}`,
      `┃ 𝄞 *Em »* ${minutos} minuto(s)`,
      `┗━◈`,
    ].join('\n'))

    setTimeout(async () => {
      try {
        await columbina.sendMessage(from, {
          text: [
            `╔━◈『 *LEMBRETE!* 』◈`,
            `┃`,
            `┃ ⏰ @${num}`,
            `┃`,
            `┃ 𝄞 ${mensagem}`,
            `┗━◈`,
          ].join('\n'),
          mentions: [sender]
        }, { quoted: info })
      } catch {}
    }, minutos * 60 * 1000)
  }
}
