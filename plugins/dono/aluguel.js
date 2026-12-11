'use strict'

const {
  parsePlan,
  formatDate,
  formatRemaining,
  getRental,
  listRentals,
  listRentalLogs,
  upsertRental,
  cancelRental,
  pauseRental,
  resumeRental,
  isEnforcementEnabled,
  setEnforcement,
  sendOwnerLog
} = require('../../database/aluguel.js')

function ownerAllowed(isDono) {
  try {
    return typeof isDono === 'function' ? Boolean(isDono()) : Boolean(isDono)
  } catch {
    return false
  }
}

function remainingFor(rental) {
  if (!rental) return 0
  if (rental.status === 'paused') return Number(rental.remaining_seconds) || 0
  return Math.max(0, Number(rental.expires_at || 0) - Math.floor(Date.now() / 1000))
}

function statusLabel(status) {
  return ({
    active: '🟢 Ativo',
    expired: '🔴 Vencido',
    paused: '🟡 Pausado',
    cancelled: '⚫ Cancelado'
  })[status] || status
}

function statusMessage(rental, enforcement) {
  if (!rental) {
    return [
      '╔━◈『 *ALUGUEL DO BOT* 』◈',
      '┃',
      `┃ ⚙️ Sistema » ${enforcement ? 'ATIVO' : 'DESATIVADO'}`,
      '┃ 📍 Licença » Não cadastrada',
      '┗━◈'
    ].join('\n')
  }

  return [
    '╔━◈『 *ALUGUEL DO BOT* 』◈',
    '┃',
    `┃ ⚙️ Sistema » ${enforcement ? 'ATIVO' : 'DESATIVADO'}`,
    `┃ 📍 Status » ${statusLabel(rental.status)}`,
    `┃ 📦 Plano » ${rental.plan_days} dias`,
    `┃ 🏷️ Grupo » ${rental.group_name || 'Grupo'}`,
    `┃ 📅 Início » ${formatDate(rental.starts_at)}`,
    `┃ ⏳ Vence » ${formatDate(rental.expires_at)}`,
    `┃ ⌛ Restante » ${formatRemaining(remainingFor(rental))}`,
    rental.note ? `┃ 📝 Nota » ${rental.note}` : null,
    '┗━◈'
  ].filter(Boolean).join('\n')
}

module.exports = {
  name: 'aluguel',
  description: 'Gerencia licenças de aluguel do bot por grupo',
  category: 'dono',
  aliases: [
    'alugar',
    'renovar',
    'aluguelstatus',
    'statusaluguel',
    'alugueis',
    'rmaluguel',
    'pausaraluguel',
    'retomaraluguel',
    'aluguelogs'
  ],

  async execute({
    columbina,
    from,
    info,
    args = [],
    command,
    reply,
    reagir,
    isGroup,
    isDono,
    sender,
    groupName,
    config
  }) {
    const cmd = String(command || 'aluguel').toLowerCase()
    const dono = ownerAllowed(isDono)
    const enforcement = isEnforcementEnabled()

    // Status pode ser consultado por qualquer membro do grupo.
    if (cmd === 'aluguelstatus' || cmd === 'statusaluguel' || (cmd === 'aluguel' && !args[0])) {
      if (!isGroup) {
        if (!dono) return reply('❌ Apenas o dono pode consultar o sistema fora de grupos.')
        return reply([
          '╔━◈『 *SISTEMA DE ALUGUEL* 』◈',
          '┃',
          `┃ ⚙️ Fiscalização » ${enforcement ? 'ATIVA' : 'DESATIVADA'}`,
          `┃ 📊 Cadastros » ${listRentals('all').length}`,
          '┃',
          '┃ 𝄞 !alugueis',
          '┃ 𝄞 !aluguelogs',
          '┗━◈'
        ].join('\n'))
      }
      return reply(statusMessage(getRental(from), enforcement))
    }

    if (!dono) {
      return reply('❌ Apenas o dono do bot pode gerenciar alugueis.')
    }

    // Liga/desliga fiscalização global.
    if (cmd === 'aluguel' && ['on','off'].includes(String(args[0] || '').toLowerCase())) {
      const enabled = String(args[0]).toLowerCase() === 'on'
      setEnforcement(enabled)
      await reagir(enabled ? '🔐' : '🔓').catch(() => {})
      return reply([
        '╔━◈『 *SISTEMA DE ALUGUEL* 』◈',
        '┃',
        `┃ ⚙️ Fiscalização » ${enabled ? 'ATIVADA' : 'DESATIVADA'}`,
        enabled
          ? '┃ 🔒 Grupos sem licença ativa passam a ter comandos bloqueados.'
          : '┃ 🔓 Os comandos voltam a funcionar sem exigir licença.',
        '┗━◈'
      ].join('\n'))
    }

    if (cmd === 'alugar' || cmd === 'renovar') {
      if (!isGroup) return reply('❌ Use este comando dentro do grupo que receberá o aluguel.')

      const days = parsePlan(args[0])
      if (!days) {
        return reply('❌ Planos disponíveis: *7d, 15d, 25d ou 30d*.\nExemplo: !alugar 30d Cliente Premium')
      }

      const note = args.slice(1).join(' ').trim()
      const old = getRental(from)
      const result = upsertRental({
        chatId: from,
        groupName: groupName || old?.group_name || 'Grupo',
        days,
        actorId: sender,
        note,
        mode: 'extend'
      })

      const rental = result.rental
      await reagir('✅').catch(() => {})

      await sendOwnerLog(
        columbina,
        config,
        result.event === 'rental_extended' ? '🔄 ALUGUEL RENOVADO' : '✅ ALUGUEL ATIVADO',
        rental,
        [
          `👤 Operador » ${sender}`,
          note ? `📝 Nota » ${note}` : null
        ].filter(Boolean)
      )

      await columbina.sendMessage(from, {
        text: [
          '╔━◈『 *ALUGUEL ATIVADO* 』◈',
          '┃',
          `┃ ✅ Plano » ${days} dias`,
          `┃ 🏷️ Grupo » ${rental.group_name}`,
          `┃ 📅 Vencimento » ${formatDate(rental.expires_at)}`,
          `┃ ⌛ Restante » ${formatRemaining(remainingFor(rental))}`,
          old?.status === 'active' && old?.expires_at > Math.floor(Date.now()/1000)
            ? '┃ 🔄 O período foi somado ao aluguel atual.'
            : null,
          '┗━◈'
        ].filter(Boolean).join('\n')
      }, { quoted: info })
      return
    }

    if (cmd === 'pausaraluguel') {
      if (!isGroup) return reply('❌ Use dentro do grupo.')
      const rental = pauseRental(from, sender)
      if (!rental) return reply('❌ Este grupo não possui aluguel ativo para pausar.')

      await sendOwnerLog(columbina, config, '⏸️ ALUGUEL PAUSADO', rental, [
        `⌛ Saldo » ${formatRemaining(rental.remaining_seconds)}`
      ])
      await reagir('⏸️').catch(() => {})
      return reply(statusMessage(rental, isEnforcementEnabled()))
    }

    if (cmd === 'retomaraluguel') {
      if (!isGroup) return reply('❌ Use dentro do grupo.')
      const rental = resumeRental(from, sender)
      if (!rental) return reply('❌ Este grupo não possui aluguel pausado.')

      await sendOwnerLog(columbina, config, '▶️ ALUGUEL RETOMADO', rental)
      await reagir('▶️').catch(() => {})
      return reply(statusMessage(rental, isEnforcementEnabled()))
    }

    if (cmd === 'rmaluguel') {
      if (!isGroup) return reply('❌ Use dentro do grupo.')
      const reason = args.join(' ').trim() || 'Cancelamento manual'
      const rental = cancelRental(from, sender, reason)
      if (!rental) return reply('❌ Não existe aluguel cadastrado neste grupo.')

      await sendOwnerLog(columbina, config, '🛑 ALUGUEL CANCELADO', rental, [
        `📝 Motivo » ${reason}`
      ])
      await reagir('🛑').catch(() => {})
      return reply(statusMessage(rental, isEnforcementEnabled()))
    }

    if (cmd === 'alugueis') {
      const filterRaw = String(args[0] || 'all').toLowerCase()
      const filter =
        ['ativos','ativo','active'].includes(filterRaw) ? 'active' :
        ['vencidos','vencido','expired'].includes(filterRaw) ? 'expired' :
        ['pausados','pausado','paused'].includes(filterRaw) ? 'paused' :
        'all'

      const rows = listRentals(filter)
      if (!rows.length) return reply('📭 Nenhum aluguel encontrado nesse filtro.')

      const lines = rows.slice(0, 30).map((r, i) => {
        const remaining = remainingFor(r)
        return [
          `┃ ${i + 1}. ${statusLabel(r.status)} • ${r.group_name || r.chat_id}`,
          `┃    ${r.plan_days}d • ${r.status === 'active' ? formatRemaining(remaining) : formatDate(r.expires_at)}`
        ].join('\n')
      })

      return reply([
        '╔━◈『 *ALUGUEIS DO BOT* 』◈',
        '┃',
        `┃ 📊 Total » ${rows.length}`,
        `┃ ⚙️ Fiscalização » ${isEnforcementEnabled() ? 'ATIVA' : 'DESATIVADA'}`,
        '┃',
        ...lines,
        rows.length > 30 ? `┃ … e mais ${rows.length - 30}` : null,
        '┗━◈'
      ].filter(Boolean).join('\n'))
    }

    if (cmd === 'aluguelogs') {
      const rows = listRentalLogs(args[0] || 20)
      if (!rows.length) return reply('📭 Nenhum log de aluguel registrado.')

      const lines = rows.map(row => {
        const when = formatDate(row.created_at)
        return `┃ #${row.id} • ${row.event} • ${row.group_name || row.chat_id} • ${when}`
      })

      return reply([
        '╔━◈『 *LOGS DE ALUGUEL* 』◈',
        '┃',
        ...lines,
        '┗━◈'
      ].join('\n'))
    }

    return reply([
      '╔━◈『 *SISTEMA DE ALUGUEL* 』◈',
      '┃',
      '┃ 𝄞 !alugar 7d|15d|25d|30d [nota]',
      '┃ 𝄞 !renovar 7d|15d|25d|30d [nota]',
      '┃ 𝄞 !aluguelstatus',
      '┃ 𝄞 !alugueis [ativos|vencidos|pausados]',
      '┃ 𝄞 !pausaraluguel',
      '┃ 𝄞 !retomaraluguel',
      '┃ 𝄞 !rmaluguel [motivo]',
      '┃ 𝄞 !aluguelogs [quantidade]',
      '┃ 𝄞 !aluguel on|off',
      '┗━◈'
    ].join('\n'))
  }
}
