module.exports = {
  name: 'addpremium',
  description: 'Adiciona ou remove usuário premium',
  category: 'dono',
  aliases: ['rmpremium', 'listpremium', 'premium'],
  async execute({ columbina, from, info, args, command, reply, reagir, isDono, commandManager }) {
    if (!isDono()) return reply('❌ Apenas o dono pode usar este comando!')

    const quoted = info.message?.extendedTextMessage?.contextInfo
    let target = quoted?.participant || quoted?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'

    if (command === 'listpremium') {
      const lista = commandManager.listPremium()
      if (!lista.length) return reply([
        `╔━◈『 *USUÁRIOS PREMIUM* 』◈`,
        `┃`,
        `┃ 𝄞 Nenhum usuário premium cadastrado.`,
        `┗━◈`,
      ].join('\n'))
      const itens = lista.map(j => `┃ 💎 +${j.split('@')[0]}`).join('\n')
      return reply([
        `╔━◈『 *USUÁRIOS PREMIUM* 』◈`,
        `┃`,
        itens,
        `┃`,
        `┃ 𝄞 *Total »* ${lista.length}`,
        `┗━◈`,
      ].join('\n'))
    }

    if (!target) return reply([
      `╔━◈『 *PREMIUM* 』◈`,
      `┃`,
      `┃ 𝄞 Marque ou informe um usuário!`,
      `┃ 𝄞 Ex: !addpremium @usuario`,
      `┗━◈`,
    ].join('\n'))

    const num = target.split('@')[0]

    if (command === 'addpremium') {
      const adicionado = commandManager.addPremium(target)
      await reagir(adicionado ? '✅' : 'ℹ️')
      reply(adicionado
        ? [`╔━◈『 *PREMIUM ADICIONADO* 』◈`, `┃`, `┃ 💎 *+${num}* agora é premium!`, `┗━◈`].join('\n')
        : `ℹ️ @${num} já é premium.`)
    } else if (command === 'rmpremium') {
      const removido = commandManager.removePremium(target)
      await reagir(removido ? '✅' : 'ℹ️')
      reply(removido
        ? [`╔━◈『 *PREMIUM REMOVIDO* 』◈`, `┃`, `┃ 𝄞 *+${num}* removido do premium.`, `┗━◈`].join('\n')
        : `ℹ️ @${num} não era premium.`)
    }
  }
}
