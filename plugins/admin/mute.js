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

function temPermissao(value) {
  try {
    return typeof value === 'function' ? Boolean(value()) : Boolean(value)
  } catch {
    return false
  }
}

module.exports = {
  name: 'mute',
  description: 'Silencia um membro e apaga automaticamente suas mensagens',
  category: 'admin',
  aliases: ['silenciar', 'calar'],
  needBotAdmin: true,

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
    isDono,
    isBotAdm
  }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')

    if (!temPermissao(isAdm) && !temPermissao(isDono)) {
      return reply('❌ Apenas administradores!')
    }

    if (!temPermissao(isBotAdm)) {
      return reply('❌ O bot precisa ser administrador para apagar as mensagens do usuário mutado.')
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
        '╔━◈『 *MUTE* 』◈',
        '┃',
        '┃ 𝄞 *Uso »* !mute @usuario [minutos]',
        '┃ 𝄞 *Ex  »* !mute @pessoa 10',
        '┃ 𝄞 *Ex  »* !mute @pessoa 2h',
        '┗━◈'
      ].join('\n'))
    }

    const targetNorm = normalizeJid(target)
    const durationText = String(q || '').replace(/@\S+/g, '').trim()
    const minutes = parseMuteMinutes(durationText)
    const untilTs = Math.floor(Date.now() / 1000) + (minutes * 60)

    muteUser(from, targetNorm, untilTs, 'mute manual com exclusão automática')

    const num = targetNorm.split('@')[0]

    await reagir('🔇').catch(() => {})

    await columbina.sendMessage(from, {
      text: [
        '╔━◈『 *MUTE ATIVO* 』◈',
        '┃',
        `┃ 🔇 *@${num}* foi silenciado!`,
        `┃ 𝄞 *Duração »* ${minutes} minuto(s)`,
        '┃ 𝄞 As mensagens serão apagadas automaticamente.',
        '┗━◈'
      ].join('\n'),
      mentions: [targetNorm]
    }, { quoted: info })
  }
}
