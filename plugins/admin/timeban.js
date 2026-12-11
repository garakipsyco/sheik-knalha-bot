'use strict'

const { convertWhatsAppUser } = require('../../arquivos/js/userManager.js')

const { isOwnerAny } = require('../../arquivos/js/ownerManager.js')

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// timebans ativos por grupo.
// Map<groupJid, Map<targetJid, state>>
const timebansAtivos = new Map()

function parseTempo(value) {
  const raw = String(value || '').trim().toLowerCase()
  const match = raw.match(/^(\d+)\s*(m|min|mins|minuto|minutos)?$/i)
  if (!match) return null

  const minutos = Number(match[1])
  if (!Number.isFinite(minutos) || minutos < 1 || minutos > 60) return null

  return minutos
}

function numero(jid) {
  return String(jid || '').split('@')[0].replace(/\D/g, '')
}

function formatarRestante(totalSegundos) {
  const minutos = Math.floor(totalSegundos / 60)
  const segundos = totalSegundos % 60

  return minutos > 0
    ? `${minutos}m ${String(segundos).padStart(2, '0')}s`
    : `${segundos}s`
}

function mensagemTimeban(jid, restante, motivo) {
  return [
    '╔━◈『 *TIMEBAN* 』◈',
    '┃',
    `┃ ⏳ *@${jid.split('@')[0]}* será removido.`,
    `┃ 𝄞 *Tempo restante »* ${formatarRestante(restante)}`,
    `┃ 𝄞 *Motivo »* ${motivo}`,
    '┃',
    '┗━◈'
  ].join('\n')
}

function mensagemCancelado(jid, motivo) {
  return [
    '╔━◈『 *TIMEBAN* 』◈',
    '┃',
    '┃ ❌ *Timeban cancelado.*',
    `┃ 👤 *@${jid.split('@')[0]}*`,
    `┃ 𝄞 *Motivo original »* ${motivo}`,
    '┃',
    '┗━◈'
  ].join('\n')
}

function getGrupoMap(from) {
  if (!timebansAtivos.has(from)) {
    timebansAtivos.set(from, new Map())
  }
  return timebansAtivos.get(from)
}

function limparGrupoSeVazio(from) {
  const grupo = timebansAtivos.get(from)
  if (grupo && grupo.size === 0) timebansAtivos.delete(from)
}

function encontrarTimebanPorAlvo(grupo, target) {
  const targetNum = numero(target)

  for (const [jid, state] of grupo.entries()) {
    if (jid === target || numero(jid) === targetNum) {
      return [jid, state]
    }
  }

  return null
}

async function cancelarState(columbina, from, jid, state) {
  state.cancelado = true

  try {
    await columbina.sendMessage(from, {
      text: mensagemCancelado(jid, state.motivo),
      mentions: [jid],
      edit: state.messageKey
    })
  } catch {
    try {
      await columbina.sendMessage(from, {
        text: mensagemCancelado(jid, state.motivo),
        mentions: [jid]
      })
    } catch {}
  }
}

module.exports = {
  name: 'timeban',
  description: 'Remove um membro após uma contagem regressiva',
  category: 'admin',
  aliases: ['banlater', 'bantempo', 'tempban'],
  needBotAdmin: true,

  async execute({
    columbina,
    from,
    info,
    args = [],
    reply,
    reagir,
    isGroup,
    isAdm,
    isBotAdm,
    isDono,
    sender,
    groupMembers = [],
    botNumber,
    donoJid
  }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')
    if (!isBotAdm) return reply('❌ Preciso ser admin para remover membros!')

    const subcomando = String(args[0] || '').toLowerCase()

    // ============================================================
    // !timeban lista
    // ============================================================
    if (subcomando === 'lista' || subcomando === 'list') {
      const grupo = timebansAtivos.get(from)

      if (!grupo || grupo.size === 0) {
        return reply('ℹ️ Não há timebans ativos neste grupo.')
      }

      const mentions = []
      const linhas = []
      const agora = Date.now()

      for (const [jid, state] of grupo.entries()) {
        if (state.cancelado) continue

        const restante = Math.max(
          0,
          Math.ceil((state.endAt - agora) / 1000)
        )

        mentions.push(jid)

        linhas.push(
          `┃ 👤 *@${jid.split('@')[0]}*`,
          `┃ ⏳ *Restam »* ${formatarRestante(restante)}`,
          `┃ 𝄞 *Motivo »* ${state.motivo}`,
          '┃'
        )
      }

      if (!linhas.length) {
        return reply('ℹ️ Não há timebans ativos neste grupo.')
      }

      return columbina.sendMessage(from, {
        text: [
          '╔━◈『 *TIMEBANS ATIVOS* 』◈',
          '┃',
          ...linhas,
          '┗━◈'
        ].join('\n'),
        mentions
      }, { quoted: info })
    }

    // ============================================================
    // !timeban cancelar
    // !timeban cancelar @user
    // ============================================================
    if (subcomando === 'cancelar' || subcomando === 'cancel') {
      const grupo = timebansAtivos.get(from)

      if (!grupo || grupo.size === 0) {
        return reply('ℹ️ Não há timebans ativos para cancelar.')
      }

      const contextInfo = info.message?.extendedTextMessage?.contextInfo

      let alvoCancelamento =
        contextInfo?.participant ||
        contextInfo?.mentionedJid?.[0] ||
        null

      if (!alvoCancelamento && args[1]) {
        const raw = String(args[1]).replace(/^@/, '')

        if (raw.includes('@')) {
          alvoCancelamento = raw
        } else {
          const n = raw.replace(/\D/g, '')
          if (n) alvoCancelamento = `${n}@s.whatsapp.net`
        }
      }

      // Sem alvo: cancela todos os timebans do grupo.
      if (!alvoCancelamento) {
        let cancelados = 0

        for (const [jid, state] of [...grupo.entries()]) {
          if (state.cancelado) continue

          await cancelarState(columbina, from, jid, state)
          grupo.delete(jid)
          cancelados++
        }

        limparGrupoSeVazio(from)
        await reagir('✅').catch(() => {})

        return reply(`✅ ${cancelados} timeban(s) cancelado(s) neste grupo.`)
      }

      // Com alvo: cancela somente aquele usuário.
      const encontrado = encontrarTimebanPorAlvo(grupo, alvoCancelamento)

      if (!encontrado) {
        return reply('❌ Esse usuário não possui um timeban ativo.')
      }

      const [jid, state] = encontrado

      await cancelarState(columbina, from, jid, state)
      grupo.delete(jid)
      limparGrupoSeVazio(from)

      await reagir('✅').catch(() => {})
      return
    }

    // ============================================================
    // Criação normal do timeban
    // ============================================================
    const contextInfo = info.message?.extendedTextMessage?.contextInfo

    let target =
      contextInfo?.participant ||
      contextInfo?.mentionedJid?.[0] ||
      null

    let tempoIndex = -1

    if (target) {
      tempoIndex = args.findIndex(arg =>
        /^\d+\s*(m|min|mins|minuto|minutos)?$/i.test(String(arg))
      )
    } else if (args[0]) {
      const rawTarget = String(args[0])

      if (/^\d+\s*(m|min|mins|minuto|minutos)?$/i.test(rawTarget)) {
        return reply('❗ Marque ou responda a mensagem do usuário.')
      }

      const targetNumber = rawTarget.replace(/\D/g, '')
      if (targetNumber) target = `${targetNumber}@s.whatsapp.net`

      tempoIndex = 1
    }

    if (!target) {
      return reply([
        '╔━◈『 *TIMEBAN* 』◈',
        '┃',
        '┃ 𝄞 *Uso »* !timeban @usuario 1min motivo',
        '┃ 𝄞 *Cancelar »* !timeban cancelar',
        '┃ 𝄞 *Cancelar user »* !timeban cancelar @usuario',
        '┃ 𝄞 *Lista »* !timeban lista',
        '┗━◈'
      ].join('\n'))
    }

    const tempoArg = args[tempoIndex] || ''
    const minutos = parseTempo(tempoArg)

    if (!minutos) {
      return reply('❌ Tempo inválido. Exemplo: !timeban @usuario 2min flood')
    }

    const motivo = args
      .filter((_, index) => {
        if (contextInfo?.participant || contextInfo?.mentionedJid?.[0]) {
          return index !== tempoIndex
        }

        return index !== 0 && index !== tempoIndex
      })
      .join(' ')
      .trim() || 'Não informado'

    const targetJid = convertWhatsAppUser(target, 'jid') || target
    const targetNum = numero(targetJid)
    const botNum = numero(botNumber)
    const senderNum = numero(sender)
    const ownerCandidates = new Set([targetJid, targetNum])
    for (const member of groupMembers) {
      const ids = [member?.id, member?.jid, member?.lid, member?.phoneNumber, member?.pn].filter(Boolean)
      if (ids.some(id => id === targetJid || numero(id) === targetNum)) ids.forEach(id => ownerCandidates.add(id))
    }
    const targetEhDono = isOwnerAny(ownerCandidates)

    if (targetEhDono) {
      await reagir('👑').catch(() => {})
      return reply('❌ O dono do bot não pode receber timeban.')
    }

    if (targetNum === botNum) {
      return reply('❌ Não posso aplicar timeban em mim mesmo!')
    }

    if (targetNum === senderNum && !isDono()) {
      return reply('❌ Você não pode aplicar timeban em si mesmo!')
    }

    let targetRealJid = null
    let isTargetAdmin = false

    for (const member of groupMembers) {
      const ids = [
        member?.id,
        member?.jid,
        member?.lid,
        member?.phoneNumber
      ].filter(Boolean)

      const match = ids.some(id =>
        id === targetJid ||
        numero(id) === targetNum
      )

      if (!match) continue

      targetRealJid =
        member.id ||
        member.jid ||
        member.phoneNumber ||
        member.lid

      isTargetAdmin =
        member.admin === 'admin' ||
        member.admin === 'superadmin'

      break
    }

    if (!targetRealJid) {
      return reply('❌ Usuário não encontrado no grupo!')
    }

    if (isTargetAdmin && !isDono()) {
      return reply('❌ Não posso aplicar timeban em um administrador!')
    }

    const grupo = getGrupoMap(from)

    const existente = encontrarTimebanPorAlvo(grupo, targetRealJid)
    if (existente) {
      return reply('⚠️ Esse usuário já possui um timeban ativo.')
    }

    const totalSegundos = minutos * 60

    await reagir('⏳').catch(() => {})

    const enviada = await columbina.sendMessage(from, {
      text: mensagemTimeban(targetRealJid, totalSegundos, motivo),
      mentions: [targetRealJid]
    }, { quoted: info })

    const state = {
      motivo,
      cancelado: false,
      messageKey: enviada.key,
      endAt: Date.now() + (totalSegundos * 1000)
    }

    grupo.set(targetRealJid, state)

    for (let restante = totalSegundos - 1; restante >= 0; restante--) {
      await sleep(1000)

      // Se !timeban cancelar foi usado, encerra a rotina.
      if (state.cancelado) {
        grupo.delete(targetRealJid)
        limparGrupoSeVazio(from)
        return
      }

      const texto = restante > 0
        ? mensagemTimeban(targetRealJid, restante, motivo)
        : [
            '╔━◈『 *TIMEBAN* 』◈',
            '┃',
            `┃ 🔨 *@${targetRealJid.split('@')[0]}* está sendo removido...`,
            `┃ 𝄞 *Motivo »* ${motivo}`,
            '┃',
            '┗━◈'
          ].join('\n')

      try {
        await columbina.sendMessage(from, {
          text: texto,
          mentions: [targetRealJid],
          edit: enviada.key
        })
      } catch {}
    }

    if (state.cancelado) {
      grupo.delete(targetRealJid)
      limparGrupoSeVazio(from)
      return
    }

    try {
      await columbina.groupParticipantsUpdate(
        from,
        [targetRealJid],
        'remove'
      )

      grupo.delete(targetRealJid)
      limparGrupoSeVazio(from)

      await reagir('✅').catch(() => {})
    } catch (error) {
      grupo.delete(targetRealJid)
      limparGrupoSeVazio(from)

      await reagir('❌').catch(() => {})
      return reply(`❌ Erro ao remover: ${error.message}`)
    }
  }
}
