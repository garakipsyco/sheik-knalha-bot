'use strict'

const { normalizeJid } = require('../../arquivos/js/exports.js')
const { muteUser } = require('../../database/db.js')

function parseMuteMinutes(value) {
  if (!value) return 10

  const match = String(value).match(/(\d+)\s*(m|min|h|hora|horas)?/i)
  if (!match) return 10

  const amount = Number(match[1])
  if (!Number.isFinite(amount) || amount <= 0) return 10

  return /h|hora/i.test(match[2] || '') ? amount * 60 : amount
}

function hasPermission(value) {
  try {
    return typeof value === 'function' ? Boolean(value()) : Boolean(value)
  } catch {
    return false
  }
}

module.exports = {
  name: 'mutebot',
  description: 'Impede um membro de usar comandos do bot sem apagar suas mensagens',
  category: 'admin',
  aliases: ['silenciarbot', 'bloquearcmd', 'mutecmd'],

  async execute({
    columbina,
    from,
    info,
    args = [],
    q = '',
    reply,
    reagir,
    isGroup,
    isAdm,
    isDono
  }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')

    if (!hasPermission(isAdm) && !hasPermission(isDono)) {
      return reply('❌ Apenas administradores!')
    }

    const contextInfo = info.message?.extendedTextMessage?.contextInfo

    let target =
      contextInfo?.participant ||
      contextInfo?.mentionedJid?.[0]

    if (!target && args[0]) {
      const number = String(args[0]).replace(/\D/g, '')
      if (number) target = `${number}@s.whatsapp.net`
    }

    if (!target) {
      return reply([
        '╔━◈『 *MUTEBOT* 』◈',
        '┃',
        '┃ 𝄞 *Uso »* !mutebot @usuario [minutos]',
        '┃ 𝄞 *Ex  »* !mutebot @pessoa 10',
        '┃ 𝄞 *Ex  »* !mutebot @pessoa 2h',
        '┃',
        '┃ O usuário poderá conversar normalmente,',
        '┃ mas não poderá usar comandos do bot.',
        '┗━◈'
      ].join('\n'))
    }

    const targetNorm = normalizeJid(target)
    const durationText = String(q || '').replace(/@\S+/g, '').trim()
    const minutes = parseMuteMinutes(durationText)
    const untilTs = Math.floor(Date.now() / 1000) + (minutes * 60)

    // Usa a mesma tabela de mute já existente, mas identifica o tipo pelo motivo.
    muteUser(from, targetNorm, untilTs, 'mutebot: bloqueio de comandos')

    const num = targetNorm.split('@')[0]

    await reagir('🤐').catch(() => {})

    await columbina.sendMessage(from, {
      text: [
        '╔━◈『 *MUTEBOT ATIVO* 』◈',
        '┃',
        `┃ 🤐 *@${num}* foi bloqueado dos comandos!`,
        `┃ 𝄞 *Duração »* ${minutes} minuto(s)`,
        '┃ 𝄞 Poderá conversar normalmente no grupo.',
        '┃ 𝄞 Os comandos do bot serão ignorados.',
        '┗━◈'
      ].join('\n'),
      mentions: [targetNorm]
    }, { quoted: info })
  }
}
