'use strict'

const { db } = require('../../database/db.js')
const {
  resolverJidNoGrupo,
  numeroDoJid
} = require('../_utils/participantes.js')

const ITENS_POR_PAGINA = 15
const MEDALHAS = ['🥇', '🥈', '🥉']

function contarAtividade(chatId) {
  const row = db.prepare(`
    SELECT COUNT(*) AS total
    FROM activity
    WHERE chat_id = ?
  `).get(chatId)

  return Number(row?.total) || 0
}

function buscarAtividade(chatId, pagina) {
  const offset = (pagina - 1) * ITENS_POR_PAGINA

  return db.prepare(`
    SELECT
      user_id,
      messages,
      media,
      updated_at
    FROM activity
    WHERE chat_id = ?
    ORDER BY messages DESC, media DESC, updated_at DESC
    LIMIT ? OFFSET ?
  `).all(chatId, ITENS_POR_PAGINA, offset)
}

function buscarTotais(chatId) {
  const row = db.prepare(`
    SELECT
      COALESCE(SUM(messages), 0) AS messages,
      COALESCE(SUM(media), 0) AS media
    FROM activity
    WHERE chat_id = ?
  `).get(chatId)

  return {
    messages: Number(row?.messages) || 0,
    media: Number(row?.media) || 0
  }
}

function formatarDataHora(sqliteDate) {
  if (!sqliteDate) return 'Sem registro'

  const iso = String(sqliteDate).replace(' ', 'T') + 'Z'
  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) return String(sqliteDate)

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date).replace(',', ' às')
}

function nivelAtividade(messages) {
  const total = Number(messages) || 0

  if (total >= 200) return '🟢 Muito ativo'
  if (total >= 100) return '🔵 Ativo'
  if (total >= 30) return '🟡 Médio'
  if (total >= 10) return '🟠 Baixo'
  return '🔴 Quase inativo'
}

module.exports = {
  name: 'ativos',
  description: 'Mostra os membros do mais ativo ao menos ativo com paginação',
  category: 'resenha',
  aliases: ['atividade', 'membrosativos', 'topativos'],

  async execute({
    columbina,
    from,
    info,
    args = [],
    reply,
    reagir,
    isGroup,
    groupMembers = [],
    config
  }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')

    const totalRegistrados = contarAtividade(from)

    if (!totalRegistrados) {
      return reply('📊 Ainda não há atividade registrada neste grupo.')
    }

    const totalPaginas = Math.max(
      1,
      Math.ceil(totalRegistrados / ITENS_POR_PAGINA)
    )

    const paginaSolicitada = Number.parseInt(args[0], 10)
    const pagina = Number.isFinite(paginaSolicitada)
      ? Math.max(1, paginaSolicitada)
      : 1

    if (pagina > totalPaginas) {
      return reply([
        '╔━◈『 *ATIVOS* 』◈',
        '┃',
        `┃ ❌ A página ${pagina} não existe.`,
        `┃ 𝄞 *Última página »* ${totalPaginas}`,
        `┃ 𝄞 *Uso »* !ativos ${totalPaginas}`,
        '┗━◈'
      ].join('\n'))
    }

    const rows = buscarAtividade(from, pagina)
    const totais = buscarTotais(from)

    await reagir('📊').catch(() => {})

    const mentions = []
    const linhas = []
    const inicioPosicao = ((pagina - 1) * ITENS_POR_PAGINA) + 1

    rows.forEach((row, index) => {
      const jid =
        resolverJidNoGrupo(row.user_id, groupMembers) ||
        row.user_id

      const numero = numeroDoJid(jid)
      const posicaoGeral = inicioPosicao + index
      const marcador =
        posicaoGeral <= 3
          ? MEDALHAS[posicaoGeral - 1]
          : `${posicaoGeral}.`

      if (jid) mentions.push(jid)

      linhas.push(
        `┃ ${marcador} *@${numero}*`,
        `┃ 𝄞 *Mensagens »* ${row.messages}`,
        `┃ 𝄞 *Mídias    »* ${row.media}`,
        `┃ 𝄞 *Nível     »* ${nivelAtividade(row.messages)}`,
        `┃ 𝄞 *Última    »* ${formatarDataHora(row.updated_at)}`,
        '┃'
      )
    })

    const nomeBot = config?.NomeDoBot || 'Sheik Knalha'
    const totalGrupo = Array.isArray(groupMembers)
      ? groupMembers.length
      : 0

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *ATIVOS • ${nomeBot}* 』◈`,
        '┃',
        `┃ 𝄞 *Página »* ${pagina}/${totalPaginas}`,
        `┃ 𝄞 *Exibidos »* ${rows.length}`,
        `┃ 𝄞 *Com atividade »* ${totalRegistrados}`,
        `┃ 𝄞 *Membros no grupo »* ${totalGrupo || 'Não informado'}`,
        `┃ 𝄞 *Mensagens totais »* ${totais.messages}`,
        `┃ 𝄞 *Mídias totais »* ${totais.media}`,
        '┃',
        ...linhas,
        `┃ 𝄞 *Próxima »* ${
          pagina < totalPaginas
            ? `!ativos ${pagina + 1}`
            : 'Última página'
        }`,
        '┗━◈'
      ].join('\n'),
      mentions: [...new Set(mentions)]
    }, { quoted: info })
  }
}
