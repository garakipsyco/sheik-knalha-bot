module.exports = {
  name: 'boton',
  description: 'Liga o bot para todos',
  category: 'dono',
  aliases: ['ligar'],
  async execute({ reply, reagir, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')
    global.botLigado = true
    await reagir('✅')
    reply([
      `╔━◈『 *BOT LIGADO* 』◈`,
      `┃`,
      `┃ 𝄞 *Status »* 🟢 Online`,
      `┃ 𝄞 Todos podem usar os comandos novamente.`,
      `┗━◈`,
    ].join('\n'))
  }
}
