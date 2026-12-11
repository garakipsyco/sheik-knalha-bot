'use strict'

// Ant-Carente Blindado
// Proteção automática contra divulgação, flood de texto, mídia, figurinha e raids.
// Basta colocar em plugins/admin e iniciar o bot.
// Não depende de comando para ser ativada.

const fs = require('fs')
const path = require('path')

const ARQUIVO_ESTADO = path.resolve(
  __dirname,
  '../../arquivos/json/antcarente_state.json'
)

const PERSISTENCIA_ATIVA = process.env.SHEIK_ANTCARENE_DISABLE_PERSISTENCE !== '1'
const TEMPO_DEDUP_MS = 2 * 60_000
const TEMPO_PUNIDO_RECENTE_MS = 30_000
const JANELA_FLOOD_MS = Math.max(
  100,
  Number(process.env.SHEIK_ANTCARENE_FLOOD_WINDOW_MS) || 8_000
)
const LIMITE_FLOOD_TOTAL = Math.max(
  3,
  Number(process.env.SHEIK_ANTCARENE_FLOOD_LIMIT) || 14
)
const LIMITE_FLOOD_ESTRUTURAL = 7
const JANELA_MIDIA_RAPIDA_MS = Math.max(
  100,
  Number(process.env.SHEIK_ANTCARENE_MEDIA_WINDOW_MS) || 10_000
)
const LIMITE_MIDIA_RAPIDA = Math.max(
  3,
  Number(process.env.SHEIK_ANTCARENE_MEDIA_LIMIT) || 10
)
const JANELA_MIDIA_ENCAMINHADA_MS = Math.max(
  100,
  Number(process.env.SHEIK_ANTCARENE_FORWARDED_MEDIA_WINDOW_MS) || 12_000
)
const LIMITE_MIDIA_ENCAMINHADA = Math.max(
  2,
  Number(process.env.SHEIK_ANTCARENE_FORWARDED_MEDIA_LIMIT) || 6
)
const JANELA_FIGURINHAS_MS = Math.max(
  100,
  Number(process.env.SHEIK_ANTCARENE_STICKER_WINDOW_MS) || 10_000
)
const LIMITE_FIGURINHAS = Math.max(
  3,
  Number(process.env.SHEIK_ANTCARENE_STICKER_LIMIT) || 10
)
const JANELA_MIDIA_SUSTENTADA_MS = Math.max(
  JANELA_MIDIA_RAPIDA_MS,
  Number(process.env.SHEIK_ANTCARENE_SUSTAINED_MEDIA_WINDOW_MS) || 30_000
)
const LIMITE_MIDIA_SUSTENTADA = Math.max(
  LIMITE_MIDIA_RAPIDA,
  Number(process.env.SHEIK_ANTCARENE_SUSTAINED_MEDIA_LIMIT) || 18
)
const JANELA_TEXTO_RAPIDO_MS = Math.max(
  100,
  Number(process.env.SHEIK_ANTCARENE_TEXT_WINDOW_MS) || 10_000
)
const LIMITE_TEXTO_RAPIDO = Math.max(
  3,
  Number(process.env.SHEIK_ANTCARENE_TEXT_LIMIT) || 12
)
const JANELA_TEXTO_SUSTENTADO_MS = Math.max(
  JANELA_TEXTO_RAPIDO_MS,
  Number(process.env.SHEIK_ANTCARENE_SUSTAINED_TEXT_WINDOW_MS) || 30_000
)
const LIMITE_TEXTO_SUSTENTADO = Math.max(
  LIMITE_TEXTO_RAPIDO,
  Number(process.env.SHEIK_ANTCARENE_SUSTAINED_TEXT_LIMIT) || 20
)
const JANELA_TEXTO_REPETIDO_MS = Math.max(
  100,
  Number(process.env.SHEIK_ANTCARENE_REPEATED_TEXT_WINDOW_MS) || 20_000
)
const LIMITE_TEXTO_REPETIDO = Math.max(
  2,
  Number(process.env.SHEIK_ANTCARENE_REPEATED_TEXT_LIMIT) || 6
)
const JANELA_RAID_GRUPO_MS = Math.max(
  100,
  Number(process.env.SHEIK_ANTCARENE_GROUP_RAID_WINDOW_MS) || 10_000
)
const LIMITE_RAID_GRUPO_TOTAL = Math.max(
  8,
  Number(process.env.SHEIK_ANTCARENE_GROUP_RAID_LIMIT) || 18
)
const LIMITE_RAID_DISTRIBUIDO_TOTAL = Math.max(
  6,
  Number(process.env.SHEIK_ANTCARENE_DISTRIBUTED_RAID_LIMIT) || 12
)
const LIMITE_REMETENTES_RAID = Math.max(
  3,
  Number(process.env.SHEIK_ANTCARENE_DISTRIBUTED_RAID_SENDERS) || 4
)
const COOLDOWN_RAID_LOCKDOWN_MS = 5_000
const JANELA_FRASE_SUSPEITA_MS = 20_000
const LIMITE_REPETICAO_FRASE = 2
const JANELA_INCIDENTES_MS = 5_000
const LIMITE_INCIDENTES_LOCKDOWN = 3
const DURACAO_LOCKDOWN_MS = Math.max(
  5_000,
  Number(process.env.SHEIK_ANTCARENE_LOCKDOWN_MS) || 30_000
)
const CACHE_METADATA_MS = 15_000
const LIMITE_HISTORICO_GRUPO = 800
const LIMITE_LIMPEZA_ATACANTE = 60
const INTERVALO_LIMPEZA_MS = 70
const PONTUACAO_BLOQUEIO = 100
const LIMITE_TEXTO_ANALISADO = 100_000
const INTERVALO_LIMPEZA_CACHE_MS = 10_000
const HISTORICO_TTL_MS = 6 * 60 * 60_000
const TEMPO_MENSAGEM_BOT_MS = 24 * 60 * 60_000
const LIMITE_MENSAGENS_BOT = 5_000
const MAX_IDADE_MENSAGEM_MS = Math.max(
  30_000,
  Number(process.env.SHEIK_ANTCARENE_MAX_MESSAGE_AGE_MS) || 120_000
)
const TOLERANCIA_FUTURO_MS = 30_000
const AQUECIMENTO_RECONEXAO_MS = Math.max(
  5_000,
  Number(process.env.SHEIK_ANTCARENE_RECONNECT_WARMUP_MS) || 20_000
)

const MONITOR_KEY = Symbol.for('sheik.antcarente.monitor.blindado')
const RUNTIME_KEY = Symbol.for('sheik.antcarente.runtime.blindado')
const TOKEN_MODULO = Symbol('antcarente-blindado-modulo')

let RedLog = mensagem => console.error(mensagem)
let CyanLog = mensagem => console.log(mensagem)
try {
  const logger = require('../../arquivos/js/logger.js')
  if (typeof logger.RedLog === 'function') RedLog = logger.RedLog
  if (typeof logger.CyanLog === 'function') CyanLog = logger.CyanLog
} catch {}

function carregarEstadoPersistente() {
  if (!PERSISTENCIA_ATIVA) return { blacklist: {}, lockdowns: {} }

  try {
    if (!fs.existsSync(ARQUIVO_ESTADO)) {
      return { blacklist: {}, lockdowns: {} }
    }

    const estado = JSON.parse(fs.readFileSync(ARQUIVO_ESTADO, 'utf8'))
    return {
      blacklist: estado?.blacklist && typeof estado.blacklist === 'object'
        ? estado.blacklist
        : {},
      lockdowns: estado?.lockdowns && typeof estado.lockdowns === 'object'
        ? estado.lockdowns
        : {}
    }
  } catch (e) {
    RedLog(`[antcarente] Estado persistente ignorado: ${e.message}`)
    return { blacklist: {}, lockdowns: {} }
  }
}

function criarRuntime() {
  const persistido = carregarEstadoPersistente()
  return {
    recebidas: new Map(),
    processados: new Map(),
    punidosRecentes: new Map(),
    punicoesAtivas: new Set(),
    flood: new Map(),
    floodMidia: new Map(),
    floodTexto: new Map(),
    floodGrupo: new Map(),
    raidLockdownRecente: new Map(),
    mensagensBot: new Map(),
    frasesSuspeitas: new Map(),
    historico: new Map(),
    metadata: new Map(),
    incidentes: new Map(),
    blacklist: new Map(Object.entries(persistido.blacklist)),
    lockdowns: new Map(
      Object.entries(persistido.lockdowns).map(([grupo, dados]) => [
        grupo,
        { ...dados, timer: null }
      ])
    ),
    lockdownsAtivando: new Set(),
    salvamentoTimer: null,
    ultimaLimpeza: 0
  }
}

const runtime = globalThis[RUNTIME_KEY] || criarRuntime()
globalThis[RUNTIME_KEY] = runtime
if (!(runtime.frasesSuspeitas instanceof Map)) {
  runtime.frasesSuspeitas = new Map()
}
if (!(runtime.floodMidia instanceof Map)) {
  runtime.floodMidia = new Map()
}
if (!(runtime.floodTexto instanceof Map)) {
  runtime.floodTexto = new Map()
}
if (!(runtime.floodGrupo instanceof Map)) {
  runtime.floodGrupo = new Map()
}
if (!(runtime.raidLockdownRecente instanceof Map)) {
  runtime.raidLockdownRecente = new Map()
}
if (!(runtime.mensagensBot instanceof Map)) {
  runtime.mensagensBot = new Map()
}
if (!Number.isFinite(runtime.ignorarFloodAte)) {
  runtime.ignorarFloodAte = 0
}

const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))

const CAMPOS_DE_TEXTO = new Set([
  'conversation',
  'text',
  'caption',
  'contentText',
  'description',
  'title',
  'subtitle',
  'footerText',
  'fileName',
  'name',
  'displayText',
  'buttonText',
  'matchedText',
  'canonicalUrl',
  'sourceUrl',
  'inviteLink',
  'body',
  'selectedDisplayText',
  'hydratedContentText',
  'paramsJson'
])

const TIPOS_ESTRUTURAIS = new Set([
  'requestPaymentMessage',
  'groupStatusMentionMessage',
  'groupMentionedMessage',
  'statusMentionMessage',
  'interactiveMessage',
  'nativeFlowMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension'
])

const TIPOS_NAO_DELETAVEIS = new Set([
  'messageContextInfo',
  'protocolMessage',
  'reactionMessage',
  'pollUpdateMessage',
  'senderKeyDistributionMessage'
])

const TIPOS_DE_MIDIA = new Set([
  'imageMessage',
  'videoMessage',
  'stickerMessage',
  'audioMessage',
  'documentMessage',
  'documentWithCaptionMessage',
  'ptvMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension'
])

const TIPOS_DE_MIDIA_FLOOD = new Set([
  ...TIPOS_DE_MIDIA,
  'contactMessage',
  'contactsArrayMessage',
  'locationMessage',
  'liveLocationMessage',
  'productMessage'
])

const TIPOS_RESPOSTA_INTERATIVA = new Set([
  'buttonsResponseMessage',
  'listResponseMessage',
  'templateButtonReplyMessage',
  'interactiveResponseMessage'
])

const FRASES_DE_CLIQUE = [
  'clique na imagem',
  'click na imagem',
  'clique na foto',
  'toque na imagem',
  'toque na foto',
  'aperte na imagem',
  'abra a imagem'
]

const MARCADORES_DE_CAMPANHA = [
  'grupo arquivado',
  'grupo novo',
  'entre no grupo',
  'link ser revogado',
  'link sera revogado',
  'novas amizades',
  'channel',
  'plataforma de caça-níqueis','plataforma de caca niqueis',
  'caça-níqueis','caca niqueis','taxa de vitórias','taxa de vitorias',
  'saques instantâneos','saques instantaneos','jogadores online',
  'depósito mínimo','deposito minimo','dinheiro real',
  'ganhe até','ganhe ate','recompensas generosas','comece a jogar','jogar agora'
]

const REGEX_LINK = /(?:https?:\/\/|hxxps?:\/\/|www\.|chat\.whatsapp\.com\/|whatsapp\.com\/(?:channel|invite)\/|wa\.me\/|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|gg|io|me|app|site|link|xyz|br|co|tv|cc|online|store|pro|dev|cloud|live|vip|top|info|biz|ly)(?:\/|\b))/i
const REGEX_LINK_WHATSAPP = /(?:chat\.whatsapp\.com\/|whatsapp\.com\/(?:channel|invite)\/|wa\.me\/)/i
const REGEX_LINK_MIDIA_CONFIAVEL = /(?:https?:\/\/|hxxps?:\/\/|www\.)?(?:(?:[a-z0-9-]+\.)*youtube\.com|(?:[a-z0-9-]+\.)*youtube-nocookie\.com|youtu\.be|(?:[a-z0-9-]+\.)*instagram\.com|instagr\.am|(?:[a-z0-9-]+\.)*tiktok\.com)(?::\d{1,5})?(?=$|[\s\/?#])(?:[\/?#][^\s<>"']*)?/gi
const REGEX_CARACTERE_INVISIVEL = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g

const HOMOGLIFOS = {
  'а': 'a', 'ɑ': 'a', 'е': 'e', 'ё': 'e', 'і': 'i', 'ї': 'i',
  'о': 'o', 'ο': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y',
  'һ': 'h', 'ѕ': 's', 'ԁ': 'd', 'ԛ': 'q', 'ԝ': 'w'
}

function substituirHomoglifos(texto) {
  return [...String(texto || '')]
    .map(caractere => HOMOGLIFOS[caractere] || caractere)
    .join('')
}

function somenteDigitos(valor) {
  return String(valor || '')
    .split('@')[0]
    .split(':')[0]
    .replace(/\D/g, '')
}

function jidParaAcao(valor) {
  const jid = String(valor || '')
  if (jid.includes('@')) return jid
  const numero = somenteDigitos(jid)
  return numero ? `${numero}@s.whatsapp.net` : ''
}

function normalizarTexto(texto) {
  return substituirHomoglifos(String(texto || '').normalize('NFKD'))
    .replace(/[\u0300-\u036f]/g, '')
    .replace(REGEX_CARACTERE_INVISIVEL, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function normalizarFrase(texto) {
  return normalizarTexto(texto)
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
}

function compactarParaDetectarLink(texto) {
  return substituirHomoglifos(String(texto || '').normalize('NFKC'))
    .replace(/[\u0300-\u036f]/g, '')
    .replace(REGEX_CARACTERE_INVISIVEL, '')
    .replace(/&(?:period|dot);|&#0*46;|&#x0*2e;/gi, '.')
    .replace(/[[(]\s*(?:dot|ponto|\.)\s*[\])]/gi, '.')
    .replace(/\s+(?:dot|ponto)\s+/gi, '.')
    .replace(/\\/g, '/')
    .toLowerCase()
    .replace(/\s+/g, '')
}

function removerLinksMidiaConfiaveis(texto) {
  let encontrados = 0
  const restante = String(texto || '').replace(
    REGEX_LINK_MIDIA_CONFIAVEL,
    () => {
      encontrados += 1
      return ' '
    }
  )

  return { restante, encontrados }
}


function timestampMensagemMs(info) {
  const valor = info?.messageTimestamp
  if (valor == null) return 0
  try {
    if (typeof valor === 'bigint') {
      const n = Number(valor)
      return n > 1e12 ? n : n * 1000
    }
    if (typeof valor === 'number') return valor > 1e12 ? valor : valor * 1000
    if (typeof valor === 'string') {
      const n = Number(valor)
      return Number.isFinite(n) ? (n > 1e12 ? n : n * 1000) : 0
    }
    if (typeof valor === 'object' && typeof valor.toNumber === 'function') {
      const n = valor.toNumber()
      return n > 1e12 ? n : n * 1000
    }
  } catch {}
  return 0
}

function mensagemEhRecente(info) {
  const timestamp = timestampMensagemMs(info)
  if (!timestamp) return false
  const idade = Date.now() - timestamp
  return idade <= MAX_IDADE_MENSAGEM_MS && idade >= -TOLERANCIA_FUTURO_MS
}

function emAquecimentoDeReconexao() {
  return Date.now() < Number(runtime.ignorarFloodAte || 0)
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

function chaveMensagemBot(grupo, id) {
  return grupo && id ? `${grupo}:${id}` : ''
}

function registrarMensagemDoBot(info) {
  const grupo = info?.key?.remoteJid
  const id = info?.key?.id
  if (!info?.key?.fromMe || !grupo?.endsWith('@g.us') || !id) return

  runtime.mensagensBot.set(chaveMensagemBot(grupo, id), Date.now())
  while (runtime.mensagensBot.size > LIMITE_MENSAGENS_BOT) {
    const primeira = runtime.mensagensBot.keys().next().value
    if (!primeira) break
    runtime.mensagensBot.delete(primeira)
  }
}

function encontrarRespostaInterativa(valor, profundidade = 0) {
  if (!valor || typeof valor !== 'object' || profundidade > 8) return null
  if (Buffer.isBuffer(valor) || valor instanceof Uint8Array) return null

  for (const [chave, conteudo] of Object.entries(valor)) {
    if (TIPOS_RESPOSTA_INTERATIVA.has(chave)) {
      return { tipo: chave, conteudo }
    }

    // A resposta precisa estar na mensagem recebida, nunca apenas dentro da
    // mensagem citada. Isso impede usar uma citação forjada como passe livre.
    if (chave === 'quotedMessage') continue
    const encontrada = encontrarRespostaInterativa(conteudo, profundidade + 1)
    if (encontrada) return encontrada
  }

  return null
}

function jidsSaoDaMesmaConta(a, b) {
  const primeiro = String(a || '').toLowerCase()
  const segundo = String(b || '').toLowerCase()
  if (!primeiro || !segundo) return false
  if (primeiro === segundo) return true

  const primeiroEhLid = primeiro.endsWith('@lid')
  const segundoEhLid = segundo.endsWith('@lid')
  if (primeiroEhLid || segundoEhLid) return false

  const numeroA = somenteDigitos(primeiro)
  const numeroB = somenteDigitos(segundo)
  return Boolean(numeroA && numeroB && numeroA === numeroB)
}

function ehInteracaoConfiavelComBot(info, bot) {
  const resposta = encontrarRespostaInterativa(info?.message)
  if (!resposta) return false

  const contexto = resposta.conteudo?.contextInfo
  const grupo = info?.key?.remoteJid
  const idOriginal = contexto?.stanzaId
  if (!grupo || !idOriginal || !contexto?.quotedMessage) return false

  const registrada = runtime.mensagensBot.has(
    chaveMensagemBot(grupo, idOriginal)
  )
  const autorOriginal = contexto?.participant
  const idsBot = [bot?.user?.id, bot?.user?.lid].filter(Boolean)
  const autorEhBot = idsBot.some(id =>
    jidsSaoDaMesmaConta(autorOriginal, id)
  )

  return registrada || autorEhBot
}

function limparMapaTemporal(mapa, limiteMs) {
  const agora = Date.now()
  for (const [chave, valor] of mapa) {
    const criadoEm = typeof valor === 'number' ? valor : valor?.criadoEm
    if (!criadoEm || agora - criadoEm > limiteMs) mapa.delete(chave)
  }
}

function limparCachesSeNecessario() {
  const agora = Date.now()
  if (agora - (runtime.ultimaLimpeza || 0) < INTERVALO_LIMPEZA_CACHE_MS) {
    return
  }
  runtime.ultimaLimpeza = agora

  limparMapaTemporal(runtime.recebidas, TEMPO_DEDUP_MS)
  limparMapaTemporal(runtime.processados, TEMPO_DEDUP_MS)
  limparMapaTemporal(runtime.punidosRecentes, TEMPO_PUNIDO_RECENTE_MS)

  for (const [chave, eventos] of runtime.flood) {
    const ativos = eventos.filter(evento =>
      agora - evento.criadoEm <= JANELA_FLOOD_MS
    )
    if (ativos.length) runtime.flood.set(chave, ativos)
    else runtime.flood.delete(chave)
  }

  for (const [chave, eventos] of runtime.floodMidia) {
    const ativos = eventos.filter(evento =>
      agora - evento.criadoEm <= JANELA_MIDIA_SUSTENTADA_MS
    )
    if (ativos.length) runtime.floodMidia.set(chave, ativos)
    else runtime.floodMidia.delete(chave)
  }

  const maiorJanelaTexto = Math.max(
    JANELA_TEXTO_SUSTENTADO_MS,
    JANELA_TEXTO_REPETIDO_MS
  )
  for (const [chave, eventos] of runtime.floodTexto) {
    const ativos = eventos.filter(evento =>
      agora - evento.criadoEm <= maiorJanelaTexto
    )
    if (ativos.length) runtime.floodTexto.set(chave, ativos)
    else runtime.floodTexto.delete(chave)
  }

  for (const [grupo, eventos] of runtime.floodGrupo) {
    const ativos = eventos.filter(evento =>
      agora - evento.criadoEm <= JANELA_RAID_GRUPO_MS
    )
    if (ativos.length) runtime.floodGrupo.set(grupo, ativos)
    else runtime.floodGrupo.delete(grupo)
  }

  limparMapaTemporal(runtime.raidLockdownRecente, COOLDOWN_RAID_LOCKDOWN_MS)
  limparMapaTemporal(runtime.mensagensBot, TEMPO_MENSAGEM_BOT_MS)

  for (const [chave, eventos] of runtime.frasesSuspeitas) {
    const ativos = eventos.filter(criadoEm =>
      agora - criadoEm <= JANELA_FRASE_SUSPEITA_MS
    )
    if (ativos.length) runtime.frasesSuspeitas.set(chave, ativos)
    else runtime.frasesSuspeitas.delete(chave)
  }

  for (const [grupo, incidentes] of runtime.incidentes) {
    const ativos = incidentes.filter(criadoEm =>
      agora - criadoEm <= JANELA_INCIDENTES_MS
    )
    if (ativos.length) runtime.incidentes.set(grupo, ativos)
    else runtime.incidentes.delete(grupo)
  }

  for (const [grupo, cache] of runtime.metadata) {
    if (!cache?.promessa && cache?.expiraEm <= agora) {
      runtime.metadata.delete(grupo)
    }
  }

  for (const [grupo, historico] of runtime.historico) {
    const recente = historico.filter(item =>
      agora - item.criadoEm <= HISTORICO_TTL_MS
    )
    if (recente.length) runtime.historico.set(grupo, recente)
    else runtime.historico.delete(grupo)
  }
}

function reservarRecebimento(info) {
  limparCachesSeNecessario()
  const id = info?.key?.id
  const grupo = info?.key?.remoteJid
  if (!id || !grupo) return true

  const chave = `${grupo}:${id}`
  if (runtime.recebidas.has(chave)) return false
  runtime.recebidas.set(chave, Date.now())
  return true
}

function reservarProcessamento(chave) {
  limparCachesSeNecessario()
  if (runtime.processados.has(chave)) return false
  runtime.processados.set(chave, Date.now())
  return true
}

function textoPodeSerColetado(chave, caminho) {
  if (CAMPOS_DE_TEXTO.has(chave)) return true
  if (/text|caption|content|description|title|footer|display|button|invite/i.test(chave)) {
    return true
  }

  if (chave !== 'url') return false
  return caminho.some(parte =>
    /button|externalAdReply|cta|nativeFlow|interactive|paramsJson/i.test(parte)
  )
}

function coletarConteudo(valor, estado, caminho = [], profundidade = 0) {
  if (!valor || profundidade > 16 || estado.textos.length >= 350) return
  if (Buffer.isBuffer(valor) || valor instanceof Uint8Array) return

  if (Array.isArray(valor)) {
    for (const item of valor) {
      coletarConteudo(item, estado, caminho, profundidade + 1)
    }
    return
  }

  if (typeof valor !== 'object') return

  for (const [chave, conteudo] of Object.entries(valor)) {
    estado.tipos.add(chave)

    // O !get mostra a mensagem investigada como quotedMessage porque responde
    // a ela. Uma citação comum não pune o autor da resposta.
    if (chave === 'quotedMessage') {
      if (conteudo && typeof conteudo === 'object') estado.citacoes.push(conteudo)
      continue
    }

    if (chave === 'requestPaymentMessage') estado.temPagamentoDisfarcado = true
    if (chave === 'isForwarded' && conteudo === true) {
      estado.temEncaminhamento = true
    }
    if (chave === 'forwardingScore') {
      const pontuacao = Number(conteudo) || 0
      estado.forwardingScore = Math.max(estado.forwardingScore, pontuacao)
      if (pontuacao > 0) estado.temEncaminhamento = true
    }
    if (
      chave === 'groupStatusMentionMessage' ||
      chave === 'groupMentionedMessage' ||
      chave === 'statusMentionMessage'
    ) {
      estado.temMencaoGrupoEmStatus = true
    }

    if (TIPOS_ESTRUTURAIS.has(chave)) estado.temEstruturaRara = true
    if (/interactive|nativeFlow|externalAdReply|cta/i.test(chave)) {
      estado.temConteudoInterativo = true
    }
    if (chave === 'name' && String(conteudo || '').toLowerCase() === 'cta_url') {
      estado.temCtaUrl = true
      estado.temConteudoInterativo = true
    }
    if (/imageMessage|videoMessage/i.test(chave) &&
        caminho.some(parte => /interactive|header|nativeFlow/i.test(parte))) {
      estado.temMidiaInterativa = true
    }
    if (/display_text|displayText/i.test(chave) &&
        /^\s*(go|entrar|acessar|jogar|abrir)\s*$/i.test(String(conteudo || ''))) {
      estado.temBotaoGo = true
    }

    if (typeof conteudo === 'string') {
      const invisiveis = conteudo.match(REGEX_CARACTERE_INVISIVEL)
      estado.caracteresInvisiveis += invisiveis?.length || 0

      if (textoPodeSerColetado(chave, caminho) && conteudo.length <= 50_000) {
        const espacoRestante = LIMITE_TEXTO_ANALISADO - estado.totalCaracteres
        if (espacoRestante > 0) {
          const fragmento = conteudo.slice(0, espacoRestante)
          estado.textos.push(fragmento)
          estado.totalCaracteres += fragmento.length
        }
      }

      if (chave === 'paramsJson' && conteudo.length <= 50_000) {
        try {
          const json = JSON.parse(conteudo)
          coletarConteudo(json, estado, [...caminho, chave], profundidade + 1)
        } catch {}
      }
      continue
    }

    coletarConteudo(conteudo, estado, [...caminho, chave], profundidade + 1)
  }
}

function extrairSinais(message) {
  const estado = {
    textos: [],
    totalCaracteres: 0,
    tipos: new Set(),
    citacoes: [],
    temPagamentoDisfarcado: false,
    temMencaoGrupoEmStatus: false,
    temEstruturaRara: false,
    temConteudoInterativo: false,
    temCtaUrl: false,
    temBotaoGo: false,
    temMidiaInterativa: false,
    temEncaminhamento: false,
    forwardingScore: 0,
    caracteresInvisiveis: 0
  }

  coletarConteudo(message, estado)

  const texto = estado.textos.join('\n')
  const textoNormalizado = normalizarTexto(texto)
  const textoParaFrase = normalizarFrase(texto)
  const textoCompactado = compactarParaDetectarLink(texto)
  const linksConfiaveis = removerLinksMidiaConfiaveis(texto)
  const restanteCompactado = compactarParaDetectarLink(
    linksConfiaveis.restante
  )
  const linkDireto = REGEX_LINK.test(texto)
  const linkCompactado = REGEX_LINK.test(textoCompactado)
  const temLink = linkDireto || linkCompactado
  const linkDiretoNaoConfiavel = REGEX_LINK.test(linksConfiaveis.restante)
  const linkCompactadoNaoConfiavel = REGEX_LINK.test(restanteCompactado)
  const temLinkNaoConfiavel =
    linkDiretoNaoConfiavel || linkCompactadoNaoConfiavel
  const temLinkConfiavel = linksConfiaveis.encontrados > 0
  const temLinkWhatsApp = REGEX_LINK_WHATSAPP.test(textoCompactado)
  const temClique = FRASES_DE_CLIQUE.some(frase =>
    textoParaFrase.includes(frase)
  )
  const marcadoresCampanha = MARCADORES_DE_CAMPANHA.filter(marcador =>
    textoNormalizado.includes(marcador)
  ).length

  return {
    ...estado,
    texto,
    textoNormalizado,
    textoExternoLimpo: texto
      .replace(REGEX_CARACTERE_INVISIVEL, '')
      .trim(),
    temLink,
    temLinkConfiavel,
    temLinkNaoConfiavel,
    temSomenteLinksConfiaveis: temLinkConfiavel && !temLinkNaoConfiavel,
    temLinkWhatsApp,
    temLinkOfuscado:
      !linkDiretoNaoConfiavel && linkCompactadoNaoConfiavel,
    temClique,
    marcadoresCampanha
  }
}

function analisarMensagem(message) {
  const sinais = extrairSinais(message)
  const tipoTopo = Object.keys(message || {})
    .find(tipo => !TIPOS_NAO_DELETAVEIS.has(tipo)) || ''

  let citacaoEstrutural = null
  if (
    tipoTopo === 'extendedTextMessage' &&
    sinais.textoExternoLimpo.length === 0 &&
    sinais.citacoes.length > 0
  ) {
    for (const citacao of sinais.citacoes.slice(0, 3)) {
      const citada = extrairSinais(citacao)
      if (
        citada.temMencaoGrupoEmStatus ||
        (citada.temPagamentoDisfarcado &&
          (citada.temLink || citada.temClique || citada.marcadoresCampanha >= 2))
      ) {
        citacaoEstrutural = citada
        break
      }
    }
  }

  let pontuacao = 0
  const evidencias = []
  const compartilhamentoMidiaConfiavel =
    sinais.temSomenteLinksConfiaveis &&
    !sinais.temPagamentoDisfarcado &&
    !sinais.temMencaoGrupoEmStatus

  if (sinais.temMencaoGrupoEmStatus) {
    pontuacao += 220
    evidencias.push('menção do grupo em status')
  }

  if (sinais.temPagamentoDisfarcado && (sinais.temLink || sinais.temClique)) {
    pontuacao += 220
    evidencias.push('pagamento disfarçado com divulgação')
  } else if (
    sinais.temPagamentoDisfarcado &&
    sinais.marcadoresCampanha >= 2
  ) {
    pontuacao += 140
    evidencias.push('pagamento com campanha de migração')
  }

  if (sinais.temLinkWhatsApp) {
    pontuacao += 160
    evidencias.push('link de grupo, canal ou WhatsApp')
  } else if (sinais.temLinkNaoConfiavel) {
    pontuacao += 120
    evidencias.push('link externo')
  }

  const propagandaInterativa =
    sinais.temConteudoInterativo &&
    sinais.temLinkNaoConfiavel &&
    (sinais.temCtaUrl || sinais.temBotaoGo) &&
    (sinais.temMidiaInterativa || sinais.marcadoresCampanha >= 2)

  if (propagandaInterativa) {
    pontuacao += 260
    evidencias.push('card interativo de divulgação com CTA externo')
  }
  if (sinais.marcadoresCampanha >= 3 && sinais.temLinkNaoConfiavel) {
    pontuacao += 180
    evidencias.push('campanha automatizada de cassino/apostas')
  }
  if (sinais.temCtaUrl && sinais.temMidiaInterativa && sinais.temLinkNaoConfiavel) {
    pontuacao += 140
    evidencias.push('imagem interativa com botão de URL')
  }

  if (sinais.temClique && !compartilhamentoMidiaConfiavel) {
    // A frase isolada é apenas um sinal. Ela só cruza o limite quando há
    // mídia, estrutura interativa, ocultação ou outro indicador de divulgação.
    pontuacao += 55
    evidencias.push('chamada para clicar em mídia')

    const temMidiaRelacionada = [...sinais.tipos]
      .some(tipo => TIPOS_DE_MIDIA.has(tipo))
    if (temMidiaRelacionada) {
      pontuacao += 70
      evidencias.push('chamada acompanhada de mídia')
    }

    if (sinais.temConteudoInterativo) {
      pontuacao += 70
      evidencias.push('chamada em conteúdo interativo')
    }

    if (sinais.caracteresInvisiveis >= 1) {
      pontuacao += 60
      evidencias.push('chamada com ocultação')
    }
  }

  if (sinais.temLinkOfuscado) {
    pontuacao += 45
    evidencias.push('link ofuscado')
  }

  if (
    sinais.caracteresInvisiveis >= 2 &&
    (sinais.temLinkNaoConfiavel ||
      sinais.temClique ||
      sinais.temPagamentoDisfarcado)
  ) {
    pontuacao += 30
    evidencias.push('caracteres invisíveis')
  }

  if (sinais.temConteudoInterativo && sinais.temLinkNaoConfiavel) {
    pontuacao += 35
    evidencias.push('link em conteúdo interativo')
  }

  if (citacaoEstrutural) {
    pontuacao += 220
    evidencias.push('citação estrutural vazia/forjada')
  }

  let codigo = 'divulgacao'
  let mensagem = 'Tentou divulgar sem permissão!!!'

  if (propagandaInterativa) {
    codigo = 'bot_divulgacao_interativa'
    mensagem = 'Bot de divulgação detectado e removido!!!'
  } else if (sinais.temMencaoGrupoEmStatus || citacaoEstrutural?.temMencaoGrupoEmStatus) {
    codigo = 'mencao_grupo_status'
    mensagem = 'Mencionou o grupo no status sem permissão!!!'
  } else if (
    sinais.temPagamentoDisfarcado ||
    citacaoEstrutural?.temPagamentoDisfarcado
  ) {
    codigo = 'pagamento_com_link'
    mensagem = 'Vai enviar link na casa do caralho!!!'
  }

  return {
    sinais,
    tipoTopo,
    violacao: pontuacao >= PONTUACAO_BLOQUEIO
      ? {
          codigo, mensagem, pontuacao, evidencias,
          forcarLockdown: propagandaInterativa
        }
      : null
  }
}

function registrarFlood(info, analise) {
  const grupo = info?.key?.remoteJid
  const sender = info?.key?.participant
  if (!grupo || !sender) return null

  const chave = `${grupo}:${sender}`
  const agora = Date.now()
  const eventos = (runtime.flood.get(chave) || [])
    .filter(evento => agora - evento.criadoEm <= JANELA_FLOOD_MS)

  const estrutural = analise?.sinais?.temEstruturaRara ||
    TIPOS_ESTRUTURAIS.has(analise?.tipoTopo)

  eventos.push({ criadoEm: agora, estrutural })
  runtime.flood.set(chave, eventos)

  const totalEstrutural = eventos.filter(evento => evento.estrutural).length
  if (
    eventos.length < LIMITE_FLOOD_TOTAL &&
    totalEstrutural < LIMITE_FLOOD_ESTRUTURAL
  ) {
    return null
  }

  return {
    codigo: 'flood_universal',
    mensagem: 'Flood de mensagens detectado!!!',
    pontuacao: 220,
    forcarLockdown: true,
    evidencias: [
      `${eventos.length} mensagens/${Math.round(JANELA_FLOOD_MS / 1000)}s`,
      `${totalEstrutural} mensagens estruturais`
    ]
  }
}

function registrarFloodMidia(info, analise) {
  const grupo = info?.key?.remoteJid
  const sender = info?.key?.participant
  if (!grupo || !sender) return null

  const tipos = [...(analise?.sinais?.tipos || [])]
    .filter(tipo => TIPOS_DE_MIDIA_FLOOD.has(tipo))
  if (!tipos.length) return null

  const chave = `${grupo}:${sender}`
  const agora = Date.now()
  const eventos = (runtime.floodMidia.get(chave) || [])
    .filter(evento => agora - evento.criadoEm <= JANELA_MIDIA_SUSTENTADA_MS)

  eventos.push({
    criadoEm: agora,
    figurinha: tipos.includes('stickerMessage'),
    encaminhada: Boolean(analise?.sinais?.temEncaminhamento),
    tipos
  })
  runtime.floodMidia.set(chave, eventos)

  const rapidas = eventos.filter(evento =>
    agora - evento.criadoEm <= JANELA_MIDIA_RAPIDA_MS
  )
  const encaminhadas = eventos.filter(evento =>
    evento.encaminhada &&
    agora - evento.criadoEm <= JANELA_MIDIA_ENCAMINHADA_MS
  )
  const figurinhas = eventos.filter(evento =>
    evento.figurinha &&
    agora - evento.criadoEm <= JANELA_FIGURINHAS_MS
  )

  let codigo = ''
  let mensagem = ''
  let evidencias = []

  if (encaminhadas.length >= LIMITE_MIDIA_ENCAMINHADA) {
    codigo = 'flood_midia_encaminhada'
    mensagem = 'Flood de mídia encaminhada detectado!!!'
    evidencias = [
      `${encaminhadas.length} mídias encaminhadas/${Math.round(JANELA_MIDIA_ENCAMINHADA_MS / 1000)}s`
    ]
  } else if (figurinhas.length >= LIMITE_FIGURINHAS) {
    codigo = 'flood_figurinhas'
    mensagem = 'Flood de figurinhas detectado!!!'
    evidencias = [
      `${figurinhas.length} figurinhas/${Math.round(JANELA_FIGURINHAS_MS / 1000)}s`
    ]
  } else if (rapidas.length >= LIMITE_MIDIA_RAPIDA) {
    codigo = 'flood_midia_rapida'
    mensagem = 'Flood de mídia detectado!!!'
    evidencias = [
      `${rapidas.length} mídias/${Math.round(JANELA_MIDIA_RAPIDA_MS / 1000)}s`
    ]
  } else if (eventos.length >= LIMITE_MIDIA_SUSTENTADA) {
    codigo = 'flood_midia_sustentada'
    mensagem = 'Flood contínuo de mídia detectado!!!'
    evidencias = [
      `${eventos.length} mídias/${Math.round(JANELA_MIDIA_SUSTENTADA_MS / 1000)}s`
    ]
  }

  if (!codigo) return null
  return {
    codigo,
    mensagem,
    pontuacao: 260,
    forcarLockdown: true,
    evidencias: [
      ...evidencias,
      `tipos: ${[...new Set(eventos.flatMap(evento => evento.tipos))].join(', ')}`
    ]
  }
}

function registrarFloodTexto(info, analise) {
  const grupo = info?.key?.remoteJid
  const sender = info?.key?.participant
  const texto = String(analise?.sinais?.textoExternoLimpo || '').trim()
  if (!grupo || !sender || !texto) return null

  const chave = `${grupo}:${sender}`
  const agora = Date.now()
  const maiorJanela = Math.max(
    JANELA_TEXTO_SUSTENTADO_MS,
    JANELA_TEXTO_REPETIDO_MS
  )
  const eventos = (runtime.floodTexto.get(chave) || [])
    .filter(evento => agora - evento.criadoEm <= maiorJanela)

  const assinatura = normalizarTexto(texto).slice(0, 500) || texto.slice(0, 500)
  eventos.push({ criadoEm: agora, assinatura })
  runtime.floodTexto.set(chave, eventos)

  const rapidos = eventos.filter(evento =>
    agora - evento.criadoEm <= JANELA_TEXTO_RAPIDO_MS
  )
  const repetidos = eventos.filter(evento =>
    evento.assinatura === assinatura &&
    agora - evento.criadoEm <= JANELA_TEXTO_REPETIDO_MS
  )

  let codigo = ''
  let mensagem = ''
  let evidencias = []

  if (repetidos.length >= LIMITE_TEXTO_REPETIDO) {
    codigo = 'flood_texto_repetido'
    mensagem = 'Flood de texto repetido detectado!!!'
    evidencias = [
      `${repetidos.length} textos iguais/${Math.round(JANELA_TEXTO_REPETIDO_MS / 1000)}s`
    ]
  } else if (rapidos.length >= LIMITE_TEXTO_RAPIDO) {
    codigo = 'flood_texto_rapido'
    mensagem = 'Flood de textos detectado!!!'
    evidencias = [
      `${rapidos.length} textos/${Math.round(JANELA_TEXTO_RAPIDO_MS / 1000)}s`
    ]
  } else if (eventos.length >= LIMITE_TEXTO_SUSTENTADO) {
    codigo = 'flood_texto_sustentado'
    mensagem = 'Flood contínuo de textos detectado!!!'
    evidencias = [
      `${eventos.length} textos/${Math.round(JANELA_TEXTO_SUSTENTADO_MS / 1000)}s`
    ]
  }

  if (!codigo) return null
  return {
    codigo,
    mensagem,
    pontuacao: 240,
    forcarLockdown: true,
    evidencias
  }
}

function registrarRaidDoGrupo(info, analise) {
  const grupo = info?.key?.remoteJid
  const sender = info?.key?.participant
  if (!grupo || !sender) return null

  const agora = Date.now()
  const eventos = (runtime.floodGrupo.get(grupo) || [])
    .filter(evento => agora - evento.criadoEm <= JANELA_RAID_GRUPO_MS)
  const temMidia = [...(analise?.sinais?.tipos || [])]
    .some(tipo => TIPOS_DE_MIDIA_FLOOD.has(tipo))

  eventos.push({ criadoEm: agora, sender, temMidia })
  runtime.floodGrupo.set(grupo, eventos)

  const remetentes = new Set(eventos.map(evento => evento.sender))
  const distribuido =
    remetentes.size >= LIMITE_REMETENTES_RAID &&
    eventos.length >= LIMITE_RAID_DISTRIBUIDO_TOTAL
  const volumeTotal = eventos.length >= LIMITE_RAID_GRUPO_TOTAL
  if (!distribuido && !volumeTotal) return null

  return {
    total: eventos.length,
    remetentes: remetentes.size,
    midias: eventos.filter(evento => evento.temMidia).length,
    evidencias: [
      `${eventos.length} mensagens no grupo/${Math.round(JANELA_RAID_GRUPO_MS / 1000)}s`,
      `${remetentes.size} remetentes`,
      `${eventos.filter(evento => evento.temMidia).length} mídias`
    ]
  }
}

function registrarFraseSuspeita(info, analise) {
  if (
    !analise?.sinais?.temClique ||
    analise?.sinais?.temSomenteLinksConfiaveis
  ) return null

  const grupo = info?.key?.remoteJid
  const sender = info?.key?.participant
  if (!grupo || !sender) return null

  const chave = `${grupo}:${sender}`
  const agora = Date.now()
  const eventos = (runtime.frasesSuspeitas.get(chave) || [])
    .filter(criadoEm => agora - criadoEm <= JANELA_FRASE_SUSPEITA_MS)
  eventos.push(agora)
  runtime.frasesSuspeitas.set(chave, eventos)

  if (eventos.length < LIMITE_REPETICAO_FRASE) return null

  return {
    codigo: 'clique_repetido',
    mensagem: 'Tentou divulgar sem permissão!!!',
    pontuacao: 140,
    evidencias: [
      `chamada suspeita repetida ${eventos.length} vezes`,
      `janela de ${Math.round(JANELA_FRASE_SUSPEITA_MS / 1000)}s`
    ]
  }
}

function combinarViolacoes(principal, flood) {
  if (!principal) return flood
  if (!flood) return principal

  return {
    ...principal,
    pontuacao: principal.pontuacao + 60,
    forcarLockdown: Boolean(principal.forcarLockdown || flood.forcarLockdown),
    evidencias: [...new Set([...principal.evidencias, ...flood.evidencias])]
  }
}

function registrarHistorico(info) {
  const chave = chaveNormalizada(info?.key)
  const grupo = chave?.remoteJid
  const sender = chave?.participant
  if (!grupo?.endsWith('@g.us') || !sender || !info?.message) return

  const tipos = Object.keys(info.message)
  if (!tipos.some(tipo => !TIPOS_NAO_DELETAVEIS.has(tipo))) return

  const historico = runtime.historico.get(grupo) || []
  if (historico.some(item => item.key.id === chave.id)) return

  historico.push({ key: chave, sender, criadoEm: Date.now() })
  if (historico.length > LIMITE_HISTORICO_GRUPO) {
    historico.splice(0, historico.length - LIMITE_HISTORICO_GRUPO)
  }
  runtime.historico.set(grupo, historico)
}

function jidsDoParticipante(participante) {
  if (!participante) return []
  if (typeof participante === 'string') return [participante]

  return [
    participante.id,
    participante.jid,
    participante.lid,
    participante.phoneNumber,
    participante.pn
  ].filter(valor => typeof valor === 'string' && valor)
}

function encontrarParticipante(participantes, jid) {
  if (!jid) return null

  return (participantes || []).find(participante => {
    const relacionados = jidsDoParticipante(participante)
    if (relacionados.includes(jid)) return true

    if (String(jid).endsWith('@lid')) return false
    const numero = somenteDigitos(jid)
    return numero && relacionados
      .filter(item => !item.endsWith('@lid'))
      .some(item => somenteDigitos(item) === numero)
  }) || null
}

function idsRelacionados(jid, participante) {
  return new Set([jid, ...jidsDoParticipante(participante)].filter(Boolean))
}

function correspondeAAlgum(relacionados, candidatos) {
  for (const candidatoOriginal of candidatos.filter(Boolean)) {
    const candidato = String(candidatoOriginal)
    if (relacionados.has(candidato)) return true

    if (!candidato.includes('@') || candidato.endsWith('@s.whatsapp.net')) {
      const numero = somenteDigitos(candidato)
      if (
        numero &&
        [...relacionados]
          .filter(item => !String(item).endsWith('@lid'))
          .some(item => somenteDigitos(item) === numero)
      ) return true
    }
  }
  return false
}

function ehConfiavel({ sender, participante, bot, config }) {
  const relacionados = idsRelacionados(sender, participante)
  const idsBot = [bot?.user?.id, bot?.user?.lid]
  const idsDono = [
    config?.NumeroDoDono,
    config?.LidDoDono,
    config?.DONO_JID,
    config?.DONO,
    config?.dono
  ]

  if (correspondeAAlgum(relacionados, idsBot)) return true
  if (correspondeAAlgum(relacionados, idsDono)) return true
  return participante?.admin === 'admin' || participante?.admin === 'superadmin'
}

function telefoneDoParticipante(participanteOuJid) {
  if (!participanteOuJid) return ''

  if (typeof participanteOuJid === 'object') {
    const telefone = participanteOuJid.phoneNumber || participanteOuJid.pn
    if (telefone) return somenteDigitos(telefone)

    const jidTelefone = [participanteOuJid.id, participanteOuJid.jid]
      .find(item => typeof item === 'string' && item.endsWith('@s.whatsapp.net'))
    return jidTelefone ? somenteDigitos(jidTelefone) : ''
  }

  const jid = String(participanteOuJid)
  if (jid.includes('@') && !jid.endsWith('@s.whatsapp.net')) return ''
  return somenteDigitos(jid)
}

function chavesDeIdentidade(sender, participante) {
  const valores = [sender, ...jidsDoParticipante(participante)].filter(Boolean)
  const chaves = new Set()

  for (const valor of valores) {
    chaves.add(String(valor).toLowerCase())
    const numero = somenteDigitos(valor)
    if (numero.length >= 7) chaves.add(`numero:${numero}`)
  }

  return [...chaves]
}

function estaNaBlacklist(sender, participante) {
  return chavesDeIdentidade(sender, participante)
    .find(chave => runtime.blacklist.has(chave)) || null
}

function serializarEstado() {
  const lockdowns = {}
  for (const [grupo, dados] of runtime.lockdowns) {
    lockdowns[grupo] = {
      originalAnnounce: Boolean(dados.originalAnnounce),
      expiresAt: Number(dados.expiresAt) || Date.now()
    }
  }

  return {
    version: 5,
    atualizadoEm: new Date().toISOString(),
    blacklist: Object.fromEntries(runtime.blacklist),
    lockdowns
  }
}

function salvarEstadoAgora() {
  if (!PERSISTENCIA_ATIVA) return true

  try {
    fs.mkdirSync(path.dirname(ARQUIVO_ESTADO), { recursive: true })
    fs.writeFileSync(
      ARQUIVO_ESTADO,
      JSON.stringify(serializarEstado(), null, 2),
      'utf8'
    )
    return true
  } catch (e) {
    RedLog(`[antcarente] Não foi possível salvar o estado: ${e.message}`)
    return false
  }
}

function agendarPersistencia() {
  if (!PERSISTENCIA_ATIVA || runtime.salvamentoTimer) return

  runtime.salvamentoTimer = setTimeout(() => {
    runtime.salvamentoTimer = null
    salvarEstadoAgora()
  }, 300)

  runtime.salvamentoTimer.unref?.()
}

function adicionarBlacklist(sender, participante, motivo) {
  const identidades = chavesDeIdentidade(sender, participante)
  const criadoEm = new Date().toISOString()
  const registro = {
    registroId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    motivo,
    criadoEm,
    identidades
  }

  for (const chave of identidades) {
    runtime.blacklist.set(chave, registro)
  }
  agendarPersistencia()
}

function idDoRegistroBlacklist(registro, chaveFallback = '') {
  if (registro?.registroId) return `id:${registro.registroId}`
  if (registro?.criadoEm || registro?.motivo) {
    return `legado:${registro?.criadoEm || ''}:${registro?.motivo || ''}`
  }
  return `chave:${chaveFallback}`
}

function agruparBlacklist() {
  const grupos = new Map()

  for (const [chave, registroOriginal] of runtime.blacklist) {
    const registro = registroOriginal && typeof registroOriginal === 'object'
      ? registroOriginal
      : { motivo: String(registroOriginal || 'desconhecido') }
    const id = idDoRegistroBlacklist(registro, chave)
    const atual = grupos.get(id) || {
      id,
      registro,
      identidades: new Set()
    }

    atual.identidades.add(String(chave).toLowerCase())
    for (const identidade of registro.identidades || []) {
      if (identidade) atual.identidades.add(String(identidade).toLowerCase())
    }
    grupos.set(id, atual)
  }

  return [...grupos.values()]
}

function candidatosDaIdentidade(valores) {
  const candidatos = new Set()

  for (const valorOriginal of valores.filter(Boolean)) {
    const valor = String(valorOriginal).trim().toLowerCase()
    if (!valor) continue
    candidatos.add(valor)

    const numero = somenteDigitos(valor)
    if (numero.length < 7 || valor.endsWith('@lid')) continue
    candidatos.add(numero)
    candidatos.add(`numero:${numero}`)
    candidatos.add(`${numero}@s.whatsapp.net`)
  }

  return candidatos
}

function limparCachesDaIdentidade(identidades) {
  const ids = [...new Set(identidades.filter(Boolean).map(String))]
  const pertence = chave => ids.some(id =>
    chave === id || String(chave).endsWith(`:${id}`) || String(chave).includes(`:${id}:`)
  )

  for (const mapa of [
    runtime.punidosRecentes,
    runtime.flood,
    runtime.floodMidia,
    runtime.floodTexto,
    runtime.frasesSuspeitas,
    runtime.processados
  ]) {
    for (const chave of mapa.keys()) {
      if (pertence(chave)) mapa.delete(chave)
    }
  }

  for (const chave of runtime.punicoesAtivas) {
    if (pertence(chave)) runtime.punicoesAtivas.delete(chave)
  }
}

function removerDaBlacklist(valoresIdentidade) {
  const candidatos = candidatosDaIdentidade(valoresIdentidade)
  if (!candidatos.size) return { registros: 0, identidades: 0, removidas: [] }

  const grupos = agruparBlacklist()
  const encontrados = grupos.filter(grupo =>
    [...grupo.identidades].some(identidade => candidatos.has(identidade))
  )
  if (!encontrados.length) {
    return { registros: 0, identidades: 0, removidas: [] }
  }

  const idsRegistros = new Set(encontrados.map(grupo => grupo.id))
  const removidas = new Set()
  for (const [chave, registro] of runtime.blacklist) {
    const id = idDoRegistroBlacklist(registro, chave)
    if (!idsRegistros.has(id) && !candidatos.has(String(chave).toLowerCase())) {
      continue
    }
    removidas.add(String(chave))
    runtime.blacklist.delete(chave)
  }

  for (const grupo of encontrados) {
    for (const identidade of grupo.identidades) removidas.add(identidade)
  }
  limparCachesDaIdentidade([...removidas])

  if (runtime.salvamentoTimer) {
    clearTimeout(runtime.salvamentoTimer)
    runtime.salvamentoTimer = null
  }
  const persistido = salvarEstadoAgora()

  return {
    registros: encontrados.length,
    identidades: removidas.size,
    removidas: [...removidas],
    persistido
  }
}

function limparTodaBlacklist() {
  const registros = agruparBlacklist().length
  const identidades = runtime.blacklist.size

  runtime.blacklist.clear()
  runtime.punidosRecentes.clear()
  runtime.punicoesAtivas.clear()
  runtime.flood.clear()
  runtime.floodMidia.clear()
  runtime.floodTexto.clear()
  runtime.floodGrupo.clear()
  runtime.frasesSuspeitas.clear()
  runtime.processados.clear()
  runtime.recebidas.clear()
  runtime.incidentes.clear()
  runtime.raidLockdownRecente.clear()

  if (runtime.salvamentoTimer) {
    clearTimeout(runtime.salvamentoTimer)
    runtime.salvamentoTimer = null
  }

  return {
    registros,
    identidades,
    persistido: salvarEstadoAgora()
  }
}

function permissaoAtiva(valor) {
  return typeof valor === 'function' ? Boolean(valor()) : Boolean(valor)
}

function painelComando(config, linhas) {
  return [
    `╔━◈『 *${nomeDoBot(config)} • Ant-Carente* 』◈`,
    `┃`,
    ...linhas.map(linha => `┃ 𝄞 ${linha}`),
    `┗━◈`
  ].join('\n')
}

function resolverAlvoDoComando(info, args, participantes) {
  const contexto = info?.message?.extendedTextMessage?.contextInfo
  const citado = contexto?.participant
  const mencionado = contexto?.mentionedJid?.[0]
  const argumento = (args || []).join(' ').trim()
  const trechoNumero = argumento.match(/\+?\d[\d\s().-]{5,}\d/)?.[0] || ''
  const numeroArgumento = somenteDigitos(trechoNumero || argumento)
  const alvoInicial = citado || mencionado || (
    numeroArgumento ? `${numeroArgumento}@s.whatsapp.net` : ''
  )
  if (!alvoInicial) return null

  const participante = encontrarParticipante(participantes, alvoInicial)
  const identidades = [
    alvoInicial,
    ...(participante ? jidsDoParticipante(participante) : [])
  ].filter(Boolean)
  const telefone = telefoneDoParticipante(participante) ||
    telefoneDoParticipante(alvoInicial) ||
    numeroArgumento

  return { alvoInicial, participante, identidades, telefone }
}

function identificarGrupoBlacklist(grupo) {
  const identidades = [...grupo.identidades]
  const jidTelefone = identidades.find(item => item.endsWith('@s.whatsapp.net'))
  const telefone = telefoneDoParticipante(jidTelefone)
  if (telefone) return `+${telefone}`

  const lid = identidades.find(item => item.endsWith('@lid'))
  const numeroLid = somenteDigitos(lid)
  return numeroLid ? `LID final ${numeroLid.slice(-6)}` : 'Identidade não resolvida'
}

async function tentarComRepeticao(acao, tentativas = 2, intervaloMs = 120) {
  let ultimoErro
  for (let tentativa = 1; tentativa <= tentativas; tentativa++) {
    try {
      return await acao()
    } catch (e) {
      ultimoErro = e
      if (tentativa < tentativas) await esperar(intervaloMs * tentativa)
    }
  }
  throw ultimoErro
}

async function obterMetadata(bot, grupoId, forcar = false) {
  const agora = Date.now()
  const cache = runtime.metadata.get(grupoId)

  if (!forcar && cache?.dados && cache.expiraEm > agora) return cache.dados
  if (!forcar && cache?.promessa) return cache.promessa

  const promessa = tentarComRepeticao(
    () => bot.groupMetadata(grupoId),
    2,
    160
  )

  runtime.metadata.set(grupoId, { promessa, expiraEm: 0 })
  try {
    const dados = await promessa
    runtime.metadata.set(grupoId, {
      dados,
      expiraEm: Date.now() + CACHE_METADATA_MS
    })
    return dados
  } catch (e) {
    runtime.metadata.delete(grupoId)
    throw e
  }
}

function invalidarMetadata(grupoId) {
  if (grupoId) runtime.metadata.delete(grupoId)
}

function nomeDoBot(config) {
  return config?.NomeDoBot || 'Sheik Knalha'
}

function mensagemDeBan(config, alvo, violacao) {
  const numero = somenteDigitos(alvo) || 'desconhecido'
  const sinais = violacao.evidencias.slice(0, 3).join(' • ')
  return [
    `╔━◈『 *${nomeDoBot(config)} • Ant-Carente* 』◈`,
    `┃`,
    `┃ 𝄞 *Ação   »* Mensagem apagada e usuário banido`,
    `┃ 𝄞 *Usuário »* @${numero}`,
    `┃ 𝄞 *Defesa  »* Blindado • ${violacao.pontuacao} pontos`,
    `┃`,
    `┃ 𝄞 *Motivo  »* ${violacao.mensagem}`,
    sinais ? `┃ 𝄞 *Sinais  »* ${sinais}` : null,
    `┗━◈`
  ].filter(Boolean).join('\n')
}

function mensagemDeBlacklist(config, alvo, motivo) {
  const numero = somenteDigitos(alvo) || 'desconhecido'
  return [
    `╔━◈『 *${nomeDoBot(config)} • Ant-Carente* 』◈`,
    `┃`,
    `┃ 𝄞 *Ação   »* Entrada bloqueada e usuário banido`,
    `┃ 𝄞 *Usuário »* @${numero}`,
    `┃ 𝄞 *Defesa  »* Blacklist persistente`,
    `┃`,
    `┃ 𝄞 *Motivo  »* ${motivo}`,
    `┗━◈`
  ].join('\n')
}

function mensagemDeLockdown(config, ativo) {
  return [
    `╔━◈『 *${nomeDoBot(config)} • Ant-Carente* 』◈`,
    `┃`,
    `┃ 𝄞 *Defesa  »* ${ativo ? 'LOCKDOWN ATIVADO 🛡️' : 'Lockdown finalizado ✅'}`,
    `┃ 𝄞 *Grupo   »* ${ativo ? 'Somente admins temporariamente' : 'Configuração original restaurada'}`,
    ativo ? `┃ 𝄞 *Tempo   »* ${Math.round(DURACAO_LOCKDOWN_MS / 1000)} segundos` : null,
    `┗━◈`
  ].filter(Boolean).join('\n')
}

async function apagarMensagem(bot, grupoId, key, silencioso = false) {
  try {
    await tentarComRepeticao(
      () => bot.sendMessage(grupoId, { delete: key }),
      2,
      100
    )
    return true
  } catch (e) {
    if (!silencioso) {
      RedLog(`[antcarente] Não foi possível apagar a mensagem: ${e.message}`)
    }
    return false
  }
}

async function removerParticipante(bot, grupoId, alvo) {
  return tentarComRepeticao(
    () => bot.groupParticipantsUpdate(grupoId, [alvo], 'remove'),
    2,
    180
  )
}

async function avisar(bot, grupoId, alvo, texto) {
  return tentarComRepeticao(
    () => bot.sendMessage(grupoId, {
      text: texto,
      mentions: alvo ? [alvo] : []
    }),
    2,
    120
  )
}

async function limparRastroDoAtacante(bot, grupoId, sender, idAtual) {
  const historico = runtime.historico.get(grupoId) || []
  const selecionadas = historico
    .filter(item => item.sender === sender && item.key.id !== idAtual)
    .slice(-LIMITE_LIMPEZA_ATACANTE)
    .reverse()

  for (let i = 0; i < selecionadas.length; i++) {
    await apagarMensagem(bot, grupoId, selecionadas[i].key, true)
    if (i < selecionadas.length - 1) await esperar(INTERVALO_LIMPEZA_MS)
  }

  const ids = new Set(selecionadas.map(item => item.key.id))
  if (idAtual) ids.add(idAtual)
  runtime.historico.set(
    grupoId,
    historico.filter(item => !ids.has(item.key.id))
  )

  return selecionadas.length
}

function agendarRestauracaoLockdown(bot, grupoId, config) {
  const dados = runtime.lockdowns.get(grupoId)
  if (!dados) return
  if (dados.timer) clearTimeout(dados.timer)

  const atraso = Math.max(0, dados.expiresAt - Date.now())
  dados.timer = setTimeout(() => {
    restaurarLockdown(bot, grupoId, config).catch(e => {
      RedLog(`[antcarente] Falha ao restaurar grupo ${grupoId}: ${e.message}`)
    })
  }, atraso)
  dados.timer.unref?.()
}

async function restaurarLockdown(bot, grupoId, config) {
  const dados = runtime.lockdowns.get(grupoId)
  if (!dados) return

  if (dados.expiresAt > Date.now()) {
    agendarRestauracaoLockdown(bot, grupoId, config)
    return
  }

  try {
    const configuracao = dados.originalAnnounce
      ? 'announcement'
      : 'not_announcement'
    await tentarComRepeticao(
      () => bot.groupSettingUpdate(grupoId, configuracao),
      3,
      250
    )
    runtime.lockdowns.delete(grupoId)
    invalidarMetadata(grupoId)
    agendarPersistencia()
    await avisar(bot, grupoId, null, mensagemDeLockdown(config, false)).catch(() => {})
  } catch (e) {
    dados.expiresAt = Date.now() + 5_000
    agendarPersistencia()
    agendarRestauracaoLockdown(bot, grupoId, config)
    throw e
  }
}

async function ativarLockdown(bot, grupoId, config) {
  if (typeof bot?.groupSettingUpdate !== 'function') return

  const existente = runtime.lockdowns.get(grupoId)
  if (existente) {
    existente.expiresAt = Date.now() + DURACAO_LOCKDOWN_MS
    agendarPersistencia()
    agendarRestauracaoLockdown(bot, grupoId, config)
    return
  }

  if (runtime.lockdownsAtivando.has(grupoId)) return
  runtime.lockdownsAtivando.add(grupoId)

  try {
    const metadata = await obterMetadata(bot, grupoId, true)
    const originalAnnounce = Boolean(metadata?.announce)
    if (originalAnnounce) return

    await tentarComRepeticao(
      () => bot.groupSettingUpdate(grupoId, 'announcement'),
      2,
      200
    )

    runtime.lockdowns.set(grupoId, {
      originalAnnounce,
      expiresAt: Date.now() + DURACAO_LOCKDOWN_MS,
      timer: null
    })
    invalidarMetadata(grupoId)
    agendarPersistencia()
    agendarRestauracaoLockdown(bot, grupoId, config)
    await avisar(bot, grupoId, null, mensagemDeLockdown(config, true)).catch(() => {})
  } catch (e) {
    RedLog(`[antcarente] Não foi possível ativar lockdown: ${e.message}`)
  } finally {
    runtime.lockdownsAtivando.delete(grupoId)
  }
}

async function registrarIncidente(bot, grupoId, config) {
  const agora = Date.now()
  const incidentes = (runtime.incidentes.get(grupoId) || [])
    .filter(criadoEm => agora - criadoEm <= JANELA_INCIDENTES_MS)
  incidentes.push(agora)
  runtime.incidentes.set(grupoId, incidentes)

  if (incidentes.length >= LIMITE_INCIDENTES_LOCKDOWN) {
    runtime.incidentes.set(grupoId, [])
    await ativarLockdown(bot, grupoId, config)
  }
}

async function ativarLockdownPorRaid({ bot, info, config, raid }) {
  const grupoId = info?.key?.remoteJid
  const sender = info?.key?.participant
  if (!grupoId || !sender || !raid) return

  const ultimo = runtime.raidLockdownRecente.get(grupoId) || 0
  if (Date.now() - ultimo < COOLDOWN_RAID_LOCKDOWN_MS) return

  let metadata
  try {
    metadata = await obterMetadata(bot, grupoId)
  } catch (e) {
    RedLog(`[antcarente] Raid detectado, mas o metadata falhou: ${e.message}`)
    return
  }

  const participante = encontrarParticipante(metadata?.participants, sender)
  if (!participante || ehConfiavel({ sender, participante, bot, config })) return

  runtime.raidLockdownRecente.set(grupoId, Date.now())
  CyanLog(`[antcarente] Raid distribuído: ${raid.evidencias.join(' • ')}`)
  await ativarLockdown(bot, grupoId, config)
}

async function recuperarLockdowns(bot, config) {
  for (const grupoId of runtime.lockdowns.keys()) {
    agendarRestauracaoLockdown(bot, grupoId, config)
  }
}

async function punirMensagem({ bot, info, config, violacao }) {
  const grupoId = info?.key?.remoteJid
  const sender = info?.key?.participant
  if (!grupoId?.endsWith('@g.us') || !sender || info.key.fromMe) return

  const chaveProcessamento = `msg:${grupoId}:${sender}:${info.key.id || ''}`
  if (!reservarProcessamento(chaveProcessamento)) return

  let metadata
  try {
    metadata = await obterMetadata(bot, grupoId)
  } catch (e) {
    runtime.processados.delete(chaveProcessamento)
    RedLog(`[antcarente] Erro ao consultar o grupo: ${e.message}`)
    return
  }

  let participante = encontrarParticipante(metadata?.participants, sender)
  if (!participante) {
    try {
      metadata = await obterMetadata(bot, grupoId, true)
      participante = encontrarParticipante(metadata?.participants, sender)
    } catch {}
  }

  if (ehConfiavel({ sender, participante, bot, config })) return

  // Com identidade ainda não sincronizada, remove a ameaça, mas não arrisca
  // banir um administrador que o metadata não conseguiu mapear.
  if (!participante) {
    await apagarMensagem(bot, grupoId, info.key)
    RedLog(`[antcarente] Mensagem removida; identidade não resolvida: ${sender}`)
    return
  }

  await apagarMensagem(bot, grupoId, info.key)

  const chavePunicao = `${grupoId}:${sender}`
  limparCachesSeNecessario()

  if (
    runtime.punicoesAtivas.has(chavePunicao) ||
    runtime.punidosRecentes.has(chavePunicao)
  ) {
    await limparRastroDoAtacante(bot, grupoId, sender, info.key.id)
    return
  }

  runtime.punicoesAtivas.add(chavePunicao)

  try {
    const alvoRemocao = participante.id || participante.jid || participante.lid || sender
    const jidTelefone = [
      participante.phoneNumber,
      participante.pn,
      participante.id,
      participante.jid
    ].find(jid => typeof jid === 'string' && jid.endsWith('@s.whatsapp.net'))
    const alvoAviso = jidTelefone || sender

    await removerParticipante(bot, grupoId, alvoRemocao)
    runtime.punidosRecentes.set(chavePunicao, Date.now())
    adicionarBlacklist(sender, participante, violacao.codigo)
    invalidarMetadata(grupoId)

    if (violacao.forcarLockdown) {
      await ativarLockdown(bot, grupoId, config)
    }

    await limparRastroDoAtacante(bot, grupoId, sender, info.key.id)
    await avisar(
      bot,
      grupoId,
      alvoAviso,
      mensagemDeBan(config, alvoAviso, violacao)
    ).catch(e => {
      RedLog(`[antcarente] Usuário banido, mas o aviso falhou: ${e.message}`)
    })

    if (!violacao.forcarLockdown) {
      await registrarIncidente(bot, grupoId, config)
    }
  } catch (e) {
    runtime.punidosRecentes.delete(chavePunicao)
    runtime.processados.delete(chaveProcessamento)
    RedLog(`[antcarente] Não foi possível banir ${sender}: ${e.message}`)
  } finally {
    runtime.punicoesAtivas.delete(chavePunicao)
  }
}

async function processarMensagemProtegida({ bot, info, config }) {
  if (!bot || !info?.message) return
  if (!info.key?.remoteJid?.endsWith('@g.us')) return

  if (info.key?.fromMe) {
    registrarMensagemDoBot(info)
    return
  }

  // Ignora replay/histórico de reconexão.
  if (!mensagemEhRecente(info)) return

  // Cliques, seleções de lista e respostas de fluxo geradas por uma mensagem
  // real do bot nunca entram nos detectores de divulgação ou flood.
  if (ehInteracaoConfiavelComBot(info, bot)) return

  if (!reservarRecebimento(info)) return

  const tiposVisiveis = Object.keys(info.message)
    .filter(tipo => !TIPOS_NAO_DELETAVEIS.has(tipo))
  if (!tiposVisiveis.length) return

  registrarHistorico(info)
  const analise = analisarMensagem(info.message)
  const aquecimento = emAquecimentoDeReconexao()

  const flood = aquecimento ? null : registrarFlood(info, analise)
  const floodMidia = aquecimento ? null : registrarFloodMidia(info, analise)
  const floodTexto = aquecimento ? null : registrarFloodTexto(info, analise)
  const raidGrupo = aquecimento ? null : registrarRaidDoGrupo(info, analise)
  const fraseRepetida = aquecimento ? null : registrarFraseSuspeita(info, analise)
  const violacao = combinarViolacoes(
    combinarViolacoes(
      combinarViolacoes(
        combinarViolacoes(analise.violacao, floodMidia),
        floodTexto
      ),
      flood
    ),
    fraseRepetida
  )

  if (raidGrupo) {
    await ativarLockdownPorRaid({
      bot,
      info,
      config: config || {},
      raid: raidGrupo
    })
  }
  if (!violacao) return

  await punirMensagem({ bot, info, config: config || {}, violacao })
}

function garantirMonitorDireto(bot, config) {
  if (!bot?.ev?.on) return

  const monitorAtual = bot[MONITOR_KEY]
  if (monitorAtual?.token === TOKEN_MODULO) {
    monitorAtual.config = config || monitorAtual.config || {}
    return
  }

  if (monitorAtual?.handler) {
    if (typeof bot.ev.off === 'function') {
      bot.ev.off('messages.upsert', monitorAtual.handler)
    } else if (typeof bot.ev.removeListener === 'function') {
      bot.ev.removeListener('messages.upsert', monitorAtual.handler)
    }
  }

  const monitor = {
    token: TOKEN_MODULO,
    config: config || {},
    handler: null
  }

  monitor.handler = ({ messages = [], type } = {}) => {
    if (type && type !== 'notify') return

    for (const info of messages) {
      if (!mensagemEhRecente(info)) continue

      processarMensagemProtegida({
        bot,
        info,
        config: monitor.config
      }).catch(e => {
        RedLog(`[antcarente] Falha no monitor direto: ${e.message}`)
      })
    }
  }

  runtime.ignorarFloodAte = Date.now() + AQUECIMENTO_RECONEXAO_MS

  bot.ev.on('messages.upsert', monitor.handler)
  bot[MONITOR_KEY] = monitor
  recuperarLockdowns(bot, monitor.config).catch(() => {})
  CyanLog('[antcarente] 🛡️ Proteção blindada conectada ao fluxo bruto de mensagens')
}

module.exports = {
  name: 'antcarente',
  aliases: ['antunban', 'antblacklist', 'antbl', 'clearbans', 'antclearbans'],
  description: 'Proteção blindada e comandos para consultar ou remover identidades da blacklist',
  category: 'admin',

  async execute({
    sock,
    columbina,
    from,
    info,
    args,
    command,
    prefix,
    reply,
    reagir,
    isGroup,
    isAdm,
    isDono,
    groupMembers,
    config
  }) {
    const bot = sock || columbina
    const comando = String(command || 'antcarente').toLowerCase()
    const prefixo = prefix || '!'
    const dono = permissaoAtiva(isDono)
    const administrador = permissaoAtiva(isAdm)

    if (!dono && (!isGroup || !administrador)) {
      return reply(painelComando(config, [
        `*Status »* Apenas administradores e o dono do bot`
      ]))
    }

    if (comando === 'clearbans' || comando === 'antclearbans') {
      if (!dono) {
        if (typeof reagir === 'function') await reagir('❌').catch(() => {})
        return reply(painelComando(config, [
          `*Clear bans »* Apenas o dono do bot`
        ]))
      }

      const resultado = limparTodaBlacklist()
      if (typeof reagir === 'function') await reagir('✅').catch(() => {})

      return reply(painelComando(config, [
        `*CLEAR BANS »* Concluído ✅`,
        `*Registros   »* ${resultado.registros} removidos`,
        `*Identidades »* ${resultado.identidades} removidas`,
        `*Caches      »* Flood, raid e punições limpos`,
        `*Persistência »* ${resultado.persistido ? 'Blacklist zerada ✅' : 'Falha ao salvar ⚠️'}`
      ]))
    }

    if (comando === 'antblacklist' || comando === 'antbl') {
      const registros = agruparBlacklist().sort((a, b) =>
        String(b.registro?.criadoEm || '').localeCompare(
          String(a.registro?.criadoEm || '')
        )
      )
      if (!registros.length) {
        return reply(painelComando(config, [
          `*Blacklist »* Vazia ✅`,
          `*Entradas  »* Nenhum membro bloqueado`
        ]))
      }

      const porPagina = 10
      const totalPaginas = Math.max(1, Math.ceil(registros.length / porPagina))
      const paginaSolicitada = Number.parseInt(args?.[0] || '1', 10)
      const pagina = Number.isFinite(paginaSolicitada)
        ? Math.min(Math.max(paginaSolicitada, 1), totalPaginas)
        : 1
      const inicio = (pagina - 1) * porPagina
      const linhas = registros
        .slice(inicio, inicio + porPagina)
        .map((grupo, indice) => {
          const motivo = String(grupo.registro?.motivo || 'desconhecido')
            .replace(/_/g, ' ')
            .slice(0, 45)
          return `*${inicio + indice + 1}.* ${identificarGrupoBlacklist(grupo)} — ${motivo}`
        })

      return reply(painelComando(config, [
        `*Blacklist »* ${registros.length} membro(s)`,
        `*Página    »* ${pagina}/${totalPaginas}`,
        ...linhas,
        totalPaginas > 1
          ? `*Próxima   »* ${prefixo}antblacklist ${Math.min(pagina + 1, totalPaginas)}`
          : `*Consulta  »* Lista completa`
      ]))
    }

    if (comando === 'antunban') {
      const alvo = resolverAlvoDoComando(info, args, groupMembers || [])
      if (!alvo) {
        return reply(painelComando(config, [
          `*Uso     »* Marque, responda ou informe o número`,
          `*Exemplo »* ${prefixo}antunban 5511999999999`
        ]))
      }

      const resultado = removerDaBlacklist(alvo.identidades)
      if (!resultado.registros) {
        if (typeof reagir === 'function') await reagir('⚠️').catch(() => {})
        return reply(painelComando(config, [
          `*Usuário »* ${alvo.telefone ? `+${alvo.telefone}` : 'identidade marcada'}`,
          `*Status  »* Não estava na blacklist`
        ]))
      }

      if (typeof reagir === 'function') await reagir('✅').catch(() => {})
      return reply(painelComando(config, [
        `*Usuário     »* ${alvo.telefone ? `+${alvo.telefone}` : 'identidade marcada'}`,
        `*Status      »* ${resultado.persistido ? 'Removido da blacklist ✅' : 'Removido apenas da memória ⚠️'}`,
        `*Registros   »* ${resultado.registros}`,
        `*Identidades »* ${resultado.identidades} removidas`,
        !resultado.persistido
          ? `*Arquivo     »* Falha ao salvar; verifique a pasta arquivos/json`
          : (alvo.telefone?.startsWith('62') || alvo.telefone?.startsWith('63'))
          ? `*Aviso       »* Códigos +62/+63 continuam bloqueados pela regra permanente`
          : `*Entrada     »* Liberada imediatamente`
      ]))
    }

    return reply(painelComando(config, [
      `*Proteção     »* Ativa automaticamente 🛡️`,
      `*Remover      »* ${prefixo}antunban @membro`,
      `*Consultar    »* ${prefixo}antblacklist`,
      `*Limpar tudo  »* ${prefixo}clearbans (somente dono)`,
      `*Página       »* ${prefixo}antblacklist 2`,
      `*Permissão    »* Administradores e dono`
    ]))
  },

  async onMessage(contexto) {
    const bot = contexto?.sock || contexto?.columbina
    const info = contexto?.info || contexto?.messages?.[0]
    const config = contexto?.config || {}

    garantirMonitorDireto(bot, config)
    await processarMensagemProtegida({ bot, info, config })
  },

  async onGroupParticipantsUpdate({ sock, columbina, update, config }) {
    const bot = sock || columbina
    if (!bot || update?.action !== 'add' || !update?.id) return

    garantirMonitorDireto(bot, config || {})
    invalidarMetadata(update.id)

    let metadata
    try {
      metadata = await obterMetadata(bot, update.id, true)
    } catch (e) {
      RedLog(`[antcarente] Erro ao consultar entrada no grupo: ${e.message}`)
      return
    }

    for (const entrada of update.participants || []) {
      const idsEntrada = jidsDoParticipante(entrada)
      const jidEntrada = idsEntrada[0] ||
        (typeof entrada === 'string' ? entrada : '')
      const participante = encontrarParticipante(
        metadata?.participants,
        jidEntrada
      ) || entrada
      const telefone = telefoneDoParticipante(participante) ||
        telefoneDoParticipante(entrada)
      const alvo = jidParaAcao(
        jidEntrada || jidsDoParticipante(participante)[0]
      )

      if (!alvo) continue
      if (ehConfiavel({
        sender: alvo,
        participante,
        bot,
        config: config || {}
      })) continue

      const chaveBlacklist = estaNaBlacklist(alvo, participante)
      const codigoPais62 = telefone.startsWith('62')
      const codigoPais63 = telefone.startsWith('63')
      const codigoPaisBloqueado = codigoPais62 || codigoPais63
      if (!codigoPaisBloqueado && !chaveBlacklist) continue

      const chave = `entrada:${update.id}:${alvo}`
      if (!reservarProcessamento(chave)) continue

      const codigoPaisMotivo = codigoPais62 ? '+62' : codigoPais63 ? '+63' : ''
      const motivo = codigoPaisBloqueado
        ? `Numero com codigo de pais ${codigoPaisMotivo} bloqueado permanentemente!!!`
        : 'Identidade presente na blacklist do Ant-Carente!!!'

      try {
        await removerParticipante(bot, update.id, alvo)
        adicionarBlacklist(
          alvo,
          participante,
          codigoPaisBloqueado ? `pais_bloqueado_${codigoPaisMotivo}` : 'reentrada'
        )
        invalidarMetadata(update.id)
      } catch (e) {
        runtime.processados.delete(chave)
        RedLog(`[antcarente] Não foi possível banir entrada ${alvo}: ${e.message}`)
        continue
      }

      await avisar(
        bot,
        update.id,
        alvo,
        mensagemDeBlacklist(config || {}, alvo, motivo)
      ).catch(e => {
        RedLog(`[antcarente] Entrada banida, mas o aviso falhou: ${e.message}`)
      })

      await registrarIncidente(bot, update.id, config || {})
    }
  }
}
