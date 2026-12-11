const { getSetting, setSetting } = require('../../database/db.js')

module.exports = {
  name: 'pmblocker',
  description: 'Ativa/desativa bloqueio de mensagens privadas',
  category: 'dono',
  aliases: ['bloquearpv', 'pmblock'],
  async execute({ args, reply, reagir, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')
    const acao = (args[0] || '').toLowerCase()
    const atual = getSetting('PM_BLOCKER_ENABLED', 'false') === 'true'

    if (acao === 'on' || acao === 'ligar') {
      setSetting('PM_BLOCKER_ENABLED', 'true')
      await reagir('✅')
      reply([
        `╔━◈『 *PM BLOCKER* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🟢 Ativado`,
        `┃ 𝄞 Mensagens privadas serão bloqueadas.`,
        `┗━◈`,
      ].join('\n'))
    } else if (acao === 'off' || acao === 'desligar') {
      setSetting('PM_BLOCKER_ENABLED', 'false')
      await reagir('✅')
      reply([
        `╔━◈『 *PM BLOCKER* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🔴 Desativado`,
        `┗━◈`,
      ].join('\n'))
    } else {
      const status = atual ? '🟢 Ativado' : '🔴 Desativado'
      reply([
        `╔━◈『 *PM BLOCKER* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* ${status}`,
        `┃ 𝄞 *Uso    »* !pmblocker on/off`,
        `┗━◈`,
      ].join('\n'))
    }
  }
}
