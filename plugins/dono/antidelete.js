const { getSetting, setSetting } = require('../../database/db.js')

module.exports = {
  name: 'antidelete',
  description: 'Ativa/desativa proteção contra apagar mensagens',
  category: 'dono',
  aliases: ['antiapagar'],
  async execute({ args, reply, reagir, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')
    const acao = (args[0] || '').toLowerCase()
    const atual = getSetting('ANTIDELETE_ENABLED', 'false') === 'true'

    if (acao === 'on' || acao === 'ligar') {
      setSetting('ANTIDELETE_ENABLED', 'true')
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-DELETE* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🟢 Ativado`,
        `┃ 𝄞 Mensagens apagadas serão reenviadas.`,
        `┗━◈`,
      ].join('\n'))
    } else if (acao === 'off' || acao === 'desligar') {
      setSetting('ANTIDELETE_ENABLED', 'false')
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-DELETE* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🔴 Desativado`,
        `┗━◈`,
      ].join('\n'))
    } else {
      const status = atual ? '🟢 Ativado' : '🔴 Desativado'
      reply([
        `╔━◈『 *ANTI-DELETE* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* ${status}`,
        `┃ 𝄞 *Uso    »* !antidelete on/off`,
        `┗━◈`,
      ].join('\n'))
    }
  }
}
