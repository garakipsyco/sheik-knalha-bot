const fs = require('fs')

function getConfig(from) {
  const p = './arquivos/json/antitrava.json'
  const data = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p)) : {}
  return data[from] || { ativo: false }
}

function setConfig(from, val) {
  const p = './arquivos/json/antitrava.json'
  const data = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p)) : {}
  data[from] = val
  fs.writeFileSync(p, JSON.stringify(data, null, 2))
}

module.exports = {
  name: 'antitrava',
  description: 'Ativa/desativa proteção contra travamento do grupo',
  category: 'admin',
  aliases: ['antistall'],
  async execute({ from, args, reply, reagir, isGroup, isAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')

    const acao = (args[0] || '').toLowerCase()
    const atual = getConfig(from)

    if (acao === 'on' || acao === 'ligar') {
      setConfig(from, { ativo: true })
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-TRAVA* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🟢 Ativado`,
        `┃ 𝄞 Mensagens de travamento serão deletadas.`,
        `┗━◈`,
      ].join('\n'))
    } else if (acao === 'off' || acao === 'desligar') {
      setConfig(from, { ativo: false })
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-TRAVA* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🔴 Desativado`,
        `┗━◈`,
      ].join('\n'))
    } else {
      const status = atual.ativo ? '🟢 Ativado' : '🔴 Desativado'
      reply([
        `╔━◈『 *ANTI-TRAVA* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* ${status}`,
        `┃ 𝄞 *Uso    »* !antitrava on/off`,
        `┗━◈`,
      ].join('\n'))
    }
  }
}
