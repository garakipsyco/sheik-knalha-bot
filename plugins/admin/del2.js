'use strict'

const QUANTIDADES_PERMITIDAS = new Set([10, 20, 30])
const LIMITE_POR_GRUPO = 500
const INTERVALO_MS = 140
const MONITOR_KEY = Symbol.for('sheik.del2.monitor')
const ESTADO_KEY = Symbol.for('sheik.del2.estado')
const TOKEN_MODULO = Symbol('del2-modulo')

const estado = globalThis[ESTADO_KEY] || {
  historicos: new Map(),
  emExecucao: new Set()
}

globalThis[ESTADO_KEY] = estado

const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))

function temPermissao(permissao) {
  try {
    return typeof permissao === 'function'
      ? Boolean(permissao())
      : Boolean(permissao)
  } catch {
    return false
  }
}

function painel(config, linhas) {
  const nomeBot = config?.NomeDoBot || 'Sheik Knalha'
  return [
    `╔━◈『 *${nomeBot} • DEL2* 』◈`,
    `┃`,
    ...linhas.map(linha => `┃ 𝄞 ${linha}`),
    `┗━◈`
  ].join('\n')
}

function chaveNormalizada(key) {
  if (!key?.remoteJid || !key?.id) return null

  const chave = {
    remoteJid: key.remoteJid,
    fromMe: Boolean(key.fromMe),
    id: key.id
  }

  if (key.participant) chave.participant = key.participant
  return chave
}

function temConteudoDeletavel(info) {
  if (!info?.message || typeof info.message !== 'object') return false

  // Eventos de exclusão, reações e atualizações não ocupam vaga no histórico.
  const tiposIgnorados = new Set([
    'messageContextInfo',
    'protocolMessage',
    'reactionMessage',
    'pollUpdateMessage',
    'senderKeyDistributionMessage'
  ])

  return Object.keys(info.message).some(tipo => !tiposIgnorados.has(tipo))
}

function registrarMensagem(info) {
  const chave = chaveNormalizada(info?.key)
  const grupo = chave?.remoteJid

  if (!grupo?.endsWith('@g.us') || !temConteudoDeletavel(info)) return

  const historico = estado.historicos.get(grupo) || []
  if (historico.some(item => item.key.id === chave.id)) return

  historico.push({
    key: chave,
    timestamp: Number(info.messageTimestamp) || Date.now()
  })

  if (historico.length > LIMITE_POR_GRUPO) {
    historico.splice(0, historico.length - LIMITE_POR_GRUPO)
  }

  estado.historicos.set(grupo, historico)
}

function garantirMonitor(bot) {
  if (!bot?.ev?.on) return

  const monitorAtual = bot[MONITOR_KEY]
  if (monitorAtual?.token === TOKEN_MODULO) return

  if (monitorAtual?.handler) {
    if (typeof bot.ev.off === 'function') {
      bot.ev.off('messages.upsert', monitorAtual.handler)
    } else if (typeof bot.ev.removeListener === 'function') {
      bot.ev.removeListener('messages.upsert', monitorAtual.handler)
    }
  }

  const handler = ({ messages = [] } = {}) => {
    for (const mensagem of messages) registrarMensagem(mensagem)
  }

  bot.ev.on('messages.upsert', handler)
  bot[MONITOR_KEY] = { token: TOKEN_MODULO, handler }
}

function removerDoHistorico(grupo, selecionadas) {
  const ids = new Set(selecionadas.map(item => item.key.id))
  const restante = (estado.historicos.get(grupo) || [])
    .filter(item => !ids.has(item.key.id))

  estado.historicos.set(grupo, restante)
}

module.exports = {
  name: 'del2',
  description: 'Apaga as últimas mensagens do grupo, inclusive as do bot',
  category: 'admin',
  aliases: ['delete2', 'apagar2'],
  needBotAdmin: true,

  onMessage({ sock, columbina, info, messages } = {}) {
    const bot = sock || columbina
    garantirMonitor(bot)
    registrarMensagem(info || messages?.[0])
  },

  async execute({
    sock,
    columbina,
    from,
    info,
    args,
    prefix,
    reply,
    reagir,
    isGroup,
    isDono,
    isAdm,
    isBotAdm,
    config
  }) {
    const bot = sock || columbina
    const quantidade = Number.parseInt(args?.[0] || '', 10)
    const prefixo = prefix || '!'

    garantirMonitor(bot)
    registrarMensagem(info)

    if (!isGroup) {
      return reply(painel(config, [
        `*Status   »* Disponível apenas em grupos`
      ]))
    }

    if (!temPermissao(isDono) && !temPermissao(isAdm)) {
      return reply(painel(config, [
        `*Status   »* Apenas donos e administradores`
      ]))
    }

    if (!temPermissao(isBotAdm)) {
      return reply(painel(config, [
        `*Status   »* O bot precisa ser administrador`
      ]))
    }

    if (!QUANTIDADES_PERMITIDAS.has(quantidade)) {
      return reply(painel(config, [
        `*Uso      »* ${prefixo}del2 10, 20 ou 30`,
        `*Exemplo  »* ${prefixo}del2 20`
      ]))
    }

    if (estado.emExecucao.has(from)) {
      return reply(painel(config, [
        `*Status   »* Já existe uma exclusão em andamento`
      ]))
    }

    estado.emExecucao.add(from)
    await reagir?.('🗑️')?.catch?.(() => {})

    const historico = estado.historicos.get(from) || []
    const selecionadas = historico.slice(-quantidade).reverse()
    let apagadas = 0
    let falhas = 0

    try {
      for (let i = 0; i < selecionadas.length; i++) {
        try {
          await bot.sendMessage(from, { delete: selecionadas[i].key })
          apagadas++
        } catch {
          falhas++
        }

        if (i < selecionadas.length - 1) await esperar(INTERVALO_MS)
      }

      // Descarta também as chaves que já expiraram ou que o WhatsApp recusou,
      // evitando que uma próxima limpeza tente apagar os mesmos itens.
      removerDoHistorico(from, selecionadas)
    } finally {
      estado.emExecucao.delete(from)
    }

    const linhas = [
      `*Status   »* Limpeza concluída ✅`,
      `*Apagadas »* ${apagadas}/${quantidade}`
    ]

    if (selecionadas.length < quantidade) {
      linhas.push(`*Cache    »* ${selecionadas.length} mensagens disponíveis`)
    }

    if (falhas > 0) linhas.push(`*Falhas   »* ${falhas}`)

    return reply(painel(config, linhas))
  }
}
