'use strict'

module.exports = {
  name: 'serpremium',
  description: 'Registra todas as identidades atuais do dono como Premium',
  category: 'dono',
  aliases: ['mepremium'],

  async execute({
    from,
    info,
    reply,
    reagir,
    isDono,
    sender,
    senderAlt,
    senderResolvido,
    commandManager,
    config
  }) {
    const dono = typeof isDono === 'function'
      ? Boolean(isDono())
      : Boolean(isDono)

    if (!dono) {
      await reagir?.('❌').catch(() => {})
      return reply('❌ Apenas o dono do bot pode usar este comando.')
    }

    if (!commandManager?.addPremiumMany || !commandManager?.isPremium) {
      return reply('❌ O gerenciador Premium atual não possui suporte ao novo sistema.')
    }

    const ids = [
      sender,
      senderAlt,
      senderResolvido,
      info?.key?.participant,
      info?.key?.participantAlt,
      info?.key?.remoteJid,
      info?.key?.remoteJidAlt,
      config?.NumeroDoDono
    ].filter(Boolean)

    const added = commandManager.addPremiumMany(ids)
    const premium = commandManager.isPremium(ids)

    await reagir?.(premium ? '💎' : '❌').catch(() => {})

    if (!premium) {
      return reply('❌ Não consegui registrar sua identidade Premium.')
    }

    return reply([
      '╔━◈『 *PREMIUM ATIVADO* 』◈',
      '┃',
      '┃ 💎 Dono reconhecido como Premium.',
      `┃ 𝄞 *Novos registros »* ${added ? 'Sim' : 'Já existiam'}`,
      '┃ 𝄞 *LID/PN »* Sincronizados',
      '┃',
      '┗━◈'
    ].join('\n'))
  }
}
