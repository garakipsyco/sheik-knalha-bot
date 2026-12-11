const fs = require('fs')

module.exports = {
  name: 'regras',
  description: 'Exibe ou define as regras do grupo',
  category: 'cmds-aleatorios',
  aliases: ['rules', 'normas'],
  async execute({ from, args, q, reply, reagir, isGroup, isAdm, isDono }) {
    const regrasPath = './arquivos/json/regras.json'
    const regras = fs.existsSync(regrasPath) ? JSON.parse(fs.readFileSync(regrasPath)) : {}

    const acao = (args[0] || '').toLowerCase()

    if (acao === 'set' || acao === 'definir') {
      if (!isAdm && !isDono()) return reply('❌ Apenas administradores podem definir regras!')
      const texto = q.slice(acao.length).trim()
      if (!texto) return reply('❗ Informe o texto das regras!\nEx: !regras set 1. Sem spam\n2. Respeite todos')
      regras[from] = texto
      fs.writeFileSync(regrasPath, JSON.stringify(regras, null, 2))
      await reagir('✅')
      return reply('✅ Regras definidas!')
    }

    const texto = regras[from]
    if (!texto) return reply([
      `╔━◈『 *REGRAS DO GRUPO* 』◈`,
      `┃`,
      `┃ 𝄞 Nenhuma regra definida ainda.`,
      `┃ 𝄞 Admins: use !regras set <texto>`,
      `┗━◈`,
    ].join('\n'))

    reply([
      `╔━◈『 *REGRAS DO GRUPO* 』◈`,
      `┃`,
      texto.split('\n').map(l => `┃ ${l}`).join('\n'),
      `┗━◈`,
    ].join('\n'))
  }
}
