module.exports = {
  name: 'botoff',
  description: 'Desliga o bot (apenas dono pode usar comandos)',
  category: 'dono',
  aliases: ['desligar'],
  async execute({ reply, reagir, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')
    global.botLigado = false
    await reagir('🌑')
    reply([
      `╔━◈『 *BOT DESLIGADO* 』◈`,
      `┃`,
      `┃ 𝄞 *Status »* 🔴 Offline`,
      `┃ 𝄞 Apenas o dono pode usar comandos.`,
      `┃ 𝄞 Use *!boton* para reativar.`,
      `┗━◈`,
    ].join('\n'))
  }
}
