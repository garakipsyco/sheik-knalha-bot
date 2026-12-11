const { getSetting, setSetting } = require('../../database/db.js')

module.exports = {
  name: 'autoread',
  description: 'Ativa/desativa leitura automática de mensagens',
  category: 'dono',
  aliases: ['autoleitura'],
  async execute({ args, reply, reagir, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')
    const acao = (args[0] || '').toLowerCase()
    const atual = getSetting('AUTOREAD_ENABLED', 'false') === 'true'

    if (acao === 'on' || acao === 'ligar') {
      setSetting('AUTOREAD_ENABLED', 'true')
      await reagir('✅')
      reply([
        `╔━◈『 *AUTO-READ* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🟢 Ativado`,
        `┃ 𝄞 Mensagens serão marcadas como lidas.`,
        `┗━◈`,
      ].join('\n'))
    } else if (acao === 'off' || acao === 'desligar') {
      setSetting('AUTOREAD_ENABLED', 'false')
      await reagir('✅')
      reply([
        `╔━◈『 *AUTO-READ* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🔴 Desativado`,
        `┗━◈`,
      ].join('\n'))
    } else {
      const status = atual ? '🟢 Ativado' : '🔴 Desativado'
      reply([
        `╔━◈『 *AUTO-READ* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* ${status}`,
        `┃ 𝄞 *Uso    »* !autoread on/off`,
        `┗━◈`,
      ].join('\n'))
    }
  }
}
