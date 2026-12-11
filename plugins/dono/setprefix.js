module.exports = {
  name: 'setprefix',
  description: 'Define o prefixo do grupo',
  category: 'dono',
  aliases: ['prefix'],
  async execute({ from, args, reply, reagir, isDono, isGroup, commandManager }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')
    if (!isGroup) return reply('❌ Apenas em grupos!')

    const newPrefix = args[0]
    if (!newPrefix || newPrefix.length > 2) return reply([
      `╔━◈『 *PREFIXO DO GRUPO* 』◈`,
      `┃`,
      `┃ 𝄞 Informe um prefixo de 1-2 caracteres!`,
      `┃ 𝄞 Ex: !setprefix /`,
      `┗━◈`,
    ].join('\n'))

    commandManager.setGroupPrefix(from, newPrefix)
    await reagir('✅')
    reply([
      `╔━◈『 *PREFIXO ATUALIZADO* 』◈`,
      `┃`,
      `┃ 𝄞 *Novo prefixo »* ${newPrefix}`,
      `┃ 𝄞 Use: ${newPrefix}menu para ver os comandos`,
      `┗━◈`,
    ].join('\n'))
  }
}
