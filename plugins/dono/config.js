const { getSetting, setSetting } = require('../../database/db.js')

const configKeys = [
  'ANTIDELETE_ENABLED',
  'PM_BLOCKER_ENABLED',
  'AUTOREAD_ENABLED',
  'AUTOTYPING_ENABLED',
  'ANTICALL_ENABLED',
  'CLEITON_AI_ENABLED',
  'SCAM_AD_BAN_ENABLED',
  'AUTO_MUTE_MINUTES',
  'BLOCKED_COUNTRY_PREFIXES'
]

function menuConfigTexto(prefix = '!') {
  const val = (key, fb = '') => getSetting(key, fb) || 'não definido'
  return [
    `╔━◈『 *CONFIGURAÇÕES* 』◈`,
    `┃`,
    `┃ 𝄞 Use: ${prefix}config CHAVE valor`,
    `┃`,
    `┃ 📵 *Presença*`,
    `┃ 𝄞 PM_BLOCKER_ENABLED  » ${val('PM_BLOCKER_ENABLED', 'false')}`,
    `┃ 𝄞 AUTOREAD_ENABLED    » ${val('AUTOREAD_ENABLED', 'false')}`,
    `┃ 𝄞 AUTOTYPING_ENABLED  » ${val('AUTOTYPING_ENABLED', 'false')}`,
    `┃ 𝄞 ANTICALL_ENABLED    » ${val('ANTICALL_ENABLED', 'false')}`,
    `┃`,
    `┃ 🤖 *IA*`,
    `┃ 𝄞 CLEITON_AI_ENABLED  » ${val('CLEITON_AI_ENABLED', 'false')}`,
    `┃`,
    `┃ 🛡️ *Moderação*`,
    `┃ 𝄞 ANTIDELETE_ENABLED       » ${val('ANTIDELETE_ENABLED', 'false')}`,
    `┃ 𝄞 AUTO_MUTE_MINUTES         » ${val('AUTO_MUTE_MINUTES', '10')}`,
    `┃ 𝄞 BLOCKED_COUNTRY_PREFIXES  » ${val('BLOCKED_COUNTRY_PREFIXES', '')}`,
    `┃`,
    `┃ 🔒 *Anti-golpe*`,
    `┃ 𝄞 SCAM_AD_BAN_ENABLED  » ${val('SCAM_AD_BAN_ENABLED', 'false')}`,
    `┗━◈`,
  ].join('\n')
}

module.exports = {
  name: 'config',
  description: 'Configura o bot via banco de dados',
  category: 'dono',
  aliases: ['menuconfig'],
  async execute({ from, args, q, prefix, reply, reagir, isDono, config }) {
    if (!isDono()) return reply('❌ Apenas o dono pode configurar o bot!')

    if (!q.trim()) return reply(menuConfigTexto(prefix))

    const [key, ...rest] = q.trim().split(/\s+/)
    const value = rest.join(' ').trim()
    if (!key || !value) return reply(menuConfigTexto(prefix))

    setSetting(key.toUpperCase(), value)
    await reagir('✅')
    reply([
      `╔━◈『 *CONFIG SALVA* 』◈`,
      `┃`,
      `┃ 𝄞 *Chave »* ${key.toUpperCase()}`,
      `┃ 𝄞 *Valor »* ${value}`,
      `┗━◈`,
    ].join('\n'))
  }
}
