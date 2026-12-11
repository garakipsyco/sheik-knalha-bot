'use strict'

const { db } = require('../../database/db.js')
const {
  jidsDoParticipante,
  jidsRelacionados,
  numeroDoJid
} = require('../_utils/participantes.js')

const { isOwnerAny } = require('../../arquivos/js/ownerManager.js')

const PREVIEW_EXPIRA_MS = 2 * 60 * 1000
const MAX_REMOVIDOS_POR_EXECUCAO = 50
const previews = new Map()

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function numeroLimpo(value) {
  return numeroDoJid(value).replace(/\D/g, '')
}

function buscarAtividade(chatId) {
  return db.prepare(`
    SELECT user_id, messages, media, updated_at
    FROM activity
    WHERE chat_id = ?
  `).all(chatId)
}

function dataUtc(sqliteDate) {
  if (!sqliteDate) return null
  const date = new Date(String(sqliteDate).replace(' ', 'T') + 'Z')
  return Number.isNaN(date.getTime()) ? null : date
}

function diasDesde(sqliteDate) {
  const date = dataUtc(sqliteDate)
  if (!date) return Infinity
  return Math.floor((Date.now() - date.getTime()) / 86400000)
}

function formatarUltima(sqliteDate) {
  const date = dataUtc(sqliteDate)
  if (!date) return 'Nunca registrada'

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date).replace(',', ' às')
}

function idsDoMembro(member) {
  return jidsDoParticipante(member)
}

function atividadeDoMembro(member, rows, groupMembers) {
  const memberIds = new Set(idsDoMembro(member))

  return rows.find(row => {
    const related = jidsRelacionados(row.user_id, groupMembers)
    return related.some(id => memberIds.has(id))
  }) || null
}

function ehProtegido(member, {
  groupAdmins = [],
  botNumber = '',
  sender = ''
} = {}) {
  const ids = idsDoMembro(member)
  const numeros = new Set(ids.map(numeroLimpo).filter(Boolean))

  const adminIds = new Set(groupAdmins.flatMap(admin => {
    const raw = typeof admin === 'string' ? [admin] : idsDoMembro(admin)
    return raw
  }))

  const ehAdmin = ids.some(id => adminIds.has(id))
  const ehDono = isOwnerAny(ids)

  const botNum = numeroLimpo(botNumber)
  const ehBot = Boolean(botNum && numeros.has(botNum))

  const senderNum = numeroLimpo(sender)
  const ehExecutor = Boolean(senderNum && numeros.has(senderNum))

  return ehAdmin || ehDono || ehBot || ehExecutor
}

function jidParaRemocao(member) {
  return (
    member?.id ||
    member?.jid ||
    member?.phoneNumber ||
    member?.lid ||
    ''
  )
}

function montarCandidatos({
  groupMembers,
  groupAdmins,
  rows,
  maxMensagens,
  minDias,
  botNumber,
  sender
}) {
  const candidatos = []

  for (const member of groupMembers) {
    if (ehProtegido(member, { groupAdmins, botNumber, sender })) continue

    const jid = jidParaRemocao(member)
    if (!jid) continue

    const activity = atividadeDoMembro(member, rows, groupMembers)
    const mensagens = Number(activity?.messages) || 0
    const midias = Number(activity?.media) || 0
    const dias = activity ? diasDesde(activity.updated_at) : Infinity

    const nuncaFalou = !activity
    const atividadeBaixa =
      mensagens <= maxMensagens &&
      dias >= minDias

    if (!nuncaFalou && !atividadeBaixa) continue

    candidatos.push({
      jid,
      mensagens,
      midias,
      updated_at: activity?.updated_at || null,
      nuncaFalou
    })
  }

  return candidatos.slice(0, MAX_REMOVIDOS_POR_EXECUCAO)
}

module.exports = {
  name: 'inativos',
  description: 'Localiza e remove membros sem atividade ou com atividade muito baixa',
  category: 'admin',
  aliases: ['removerinativos', 'limparinativos', 'kickinativos'],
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
    groupAdmins = [],
    botNumber
  }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')
    if (!isBotAdm) return reply('❌ Preciso ser admin para remover membros!')

    const subcomando = String(args[0] || '').toLowerCase()

    if (subcomando === 'cancelar') {
      previews.delete(from)
      await reagir('✅').catch(() => {})
      return reply('✅ Remoção de inativos cancelada.')
    }

    if (subcomando === 'confirmar') {
      const preview = previews.get(from)

      if (!preview) {
        return reply('❌ Não existe uma lista pendente. Use !inativos primeiro.')
      }

      if (Date.now() > preview.expiresAt) {
        previews.delete(from)
        return reply('⌛ A confirmação expirou. Gere uma nova lista com !inativos.')
      }

      previews.delete(from)
      await reagir('⏳').catch(() => {})

      let removidos = 0
      const falhas = []

      // Remove em pequenos lotes para reduzir erros e limitações do WhatsApp.
      for (let i = 0; i < preview.candidatos.length; i += 5) {
        const lote = preview.candidatos
          .slice(i, i + 5)
          .map(item => item.jid)

        try {
          const result = await columbina.groupParticipantsUpdate(
            from,
            lote,
            'remove'
          )

          const respostas = Array.isArray(result) ? result : []
          if (!respostas.length) {
            removidos += lote.length
          } else {
            respostas.forEach((resposta, index) => {
              const status = String(
                resposta?.status ||
                resposta?.content?.status ||
                ''
              )

              if (!status || status === '200') removidos++
              else falhas.push(lote[index] || 'desconhecido')
            })
          }
        } catch {
          falhas.push(...lote)
        }

        await sleep(1200)
      }

      await reagir(falhas.length ? '⚠️' : '✅').catch(() => {})

      return reply([
        '╔━◈『 *LIMPEZA CONCLUÍDA* 』◈',
        '┃',
        `┃ 🗑️ *Removidos »* ${removidos}`,
        `┃ ⚠️ *Falhas »* ${falhas.length}`,
        '┗━◈'
      ].join('\n'))
    }

    const maxMensagensArg = Number.parseInt(args[0], 10)
    const minDiasArg = Number.parseInt(args[1], 10)

    const maxMensagens = Number.isFinite(maxMensagensArg)
      ? Math.max(0, Math.min(maxMensagensArg, 100))
      : 5

    const minDias = Number.isFinite(minDiasArg)
      ? Math.max(1, Math.min(minDiasArg, 365))
      : 7

    const rows = buscarAtividade(from)
    const candidatos = montarCandidatos({
      groupMembers,
      groupAdmins,
      rows,
      maxMensagens,
      minDias,
      botNumber,
      sender
    })

    if (!candidatos.length) {
      return reply([
        '╔━◈『 *MEMBROS INATIVOS* 』◈',
        '┃',
        '┃ ✅ Nenhum candidato encontrado.',
        `┃ 𝄞 *Limite »* até ${maxMensagens} mensagens`,
        `┃ 𝄞 *Inatividade »* ${minDias}+ dias`,
        '┗━◈'
      ].join('\n'))
    }

    previews.set(from, {
      candidatos,
      expiresAt: Date.now() + PREVIEW_EXPIRA_MS
    })

    const mentions = candidatos.map(item => item.jid)
    const linhas = candidatos.slice(0, 20).map((item, index) => [
      `┃ ${index + 1}. *@${numeroDoJid(item.jid)}*`,
      `┃ 𝄞 *Mensagens »* ${item.mensagens}`,
      `┃ 𝄞 *Mídias »* ${item.midias}`,
      `┃ 𝄞 *Última »* ${formatarUltima(item.updated_at)}`,
      '┃'
    ].join('\n'))

    await reagir('⚠️').catch(() => {})

    await columbina.sendMessage(from, {
      text: [
        '╔━◈『 *REMOÇÃO DE INATIVOS* 』◈',
        '┃',
        `┃ ⚠️ *Candidatos »* ${candidatos.length}`,
        `┃ 𝄞 *Critério »* até ${maxMensagens} mensagens`,
        `┃ 𝄞 *Sem falar há »* ${minDias}+ dias`,
        '┃',
        ...linhas,
        candidatos.length > 20
          ? `┃ ... e mais ${candidatos.length - 20}`
          : '',
        '┃',
        '┃ Digite *!inativos confirmar* para remover.',
        '┃ Digite *!inativos cancelar* para cancelar.',
        '┃ A confirmação expira em 2 minutos.',
        '┗━◈'
      ].filter(Boolean).join('\n'),
      mentions
    }, { quoted: info })
  }
}
