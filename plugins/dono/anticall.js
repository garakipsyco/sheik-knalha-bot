const { getSetting, setSetting } = require('../../database/db.js')

module.exports = {
  name: 'anticall',
  description: 'Ativa/desativa bloqueio de chamadas',
  category: 'dono',
  aliases: ['blockcall'],
  async execute({ args, reply, reagir, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')
    const acao = (args[0] || '').toLowerCase()
    const atual = getSetting('ANTICALL_ENABLED', 'false') === 'true'

    if (acao === 'on' || acao === 'ligar') {
      setSetting('ANTICALL_ENABLED', 'true')
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-CALL* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🟢 Ativado`,
        `┃ 𝄞 Chamadas serão rejeitadas automaticamente.`,
        `┗━◈`,
      ].join('\n'))
    } else if (acao === 'off' || acao === 'desligar') {
      setSetting('ANTICALL_ENABLED', 'false')
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-CALL* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🔴 Desativado`,
        `┗━◈`,
      ].join('\n'))
    } else {
      const status = atual ? '🟢 Ativado' : '🔴 Desativado'
      reply([
        `╔━◈『 *ANTI-CALL* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* ${status}`,
        `┃ 𝄞 *Uso    »* !anticall on/off`,
        `┗━◈`,
      ].join('\n'))
    }
  }
}
