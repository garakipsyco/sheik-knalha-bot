const fs = require('fs')

function getConfig(from) {
  const p = './arquivos/json/antiflood.json'
  const data = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p)) : {}
  return data[from] || { ativo: false, limite: 5, janela: 10 }
}

function setConfig(from, val) {
  const p = './arquivos/json/antiflood.json'
  const data = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p)) : {}
  data[from] = { ...getConfig(from), ...val }
  fs.writeFileSync(p, JSON.stringify(data, null, 2))
}

module.exports = {
  name: 'antiflood',
  description: 'Ativa/desativa proteção contra flood',
  category: 'admin',
  aliases: ['antispam'],
  async execute({ from, args, reply, reagir, isGroup, isAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')

    const acao = (args[0] || '').toLowerCase()
    const atual = getConfig(from)

    if (acao === 'on' || acao === 'ligar') {
      setConfig(from, { ativo: true })
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-FLOOD* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🟢 Ativado`,
        `┃ 𝄞 *Limite »* ${atual.limite} msgs / ${atual.janela}s`,
        `┃ 𝄞 Ajuste: !antiflood set <msgs> <seg>`,
        `┗━◈`,
      ].join('\n'))
    } else if (acao === 'off' || acao === 'desligar') {
      setConfig(from, { ativo: false })
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-FLOOD* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* 🔴 Desativado`,
        `┗━◈`,
      ].join('\n'))
    } else if (acao === 'set') {
      const [, limiteStr, janelaStr] = args
      const limite = parseInt(limiteStr) || atual.limite
      const janela = parseInt(janelaStr) || atual.janela
      setConfig(from, { limite, janela })
      await reagir('✅')
      reply([
        `╔━◈『 *ANTI-FLOOD AJUSTADO* 』◈`,
        `┃`,
        `┃ 𝄞 *Limite »* ${limite} msgs`,
        `┃ 𝄞 *Janela »* ${janela}s`,
        `┗━◈`,
      ].join('\n'))
    } else {
      const status = atual.ativo ? '🟢 Ativado' : '🔴 Desativado'
      reply([
        `╔━◈『 *ANTI-FLOOD* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* ${status}`,
        `┃ 𝄞 *Limite »* ${atual.limite} msgs / ${atual.janela}s`,
        `┃ 𝄞 *Uso    »* !antiflood on/off`,
        `┃ 𝄞 *Ajuste »* !antiflood set <msgs> <seg>`,
        `┗━◈`,
      ].join('\n'))
    }
  }
}
