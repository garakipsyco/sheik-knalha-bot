'use strict'

/**
 * viewonce.js — utilitários de mídia (inclusive visualização única)
 * Salve em: arquivos/js/viewonce.js  (junto do exports.js e exif2.js)
 *
 * O que ele resolve:
 *  1) Desembrulha TODOS os contêineres (ephemeral, viewOnce V1/V2/V2Extension/V3, editedMessage...)
 *  2) Quando alguém responde uma visu única, o WhatsApp costuma entregar no quotedMessage só uma
 *     "casca" sem mediaKey/directPath. Por isso o bot guarda a mensagem ORIGINAL (completa) no
 *     momento em que ela chega e busca ela pelo stanzaId quando o comando é usado.
 *  3) Baixa com downloadMediaMessage usando a key correta (permite pedir reupload se o CDN expirou).
 */

const WRAPPERS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'viewOnceMessageV3',
  'documentWithCaptionMessage',
  'editedMessage',
  'deviceSentMessage'
]

const MEDIA_KEYS = [
  ['imageMessage', 'image'],
  ['videoMessage', 'video'],
  ['stickerMessage', 'sticker']
]

const CACHE_TTL = 6 * 60 * 60 * 1000 // 6h
const CACHE_MAX = 500
const cache = new Map() // stanzaId -> { msg, at }
const attached = new WeakSet()

const noop = () => {}
const silentLogger = {
  level: 'silent', trace: noop, debug: noop, info: noop, warn: noop, error: noop, fatal: noop,
  child() { return silentLogger }
}

// ───────────── Baileys (import dinâmico, funciona em projeto CommonJS) ─────────────
let baileysPromise = null
function loadBaileys() {
  if (!baileysPromise) {
    baileysPromise = import('@systemzero/baileys').catch(e => { baileysPromise = null; throw e })
  }
  return baileysPromise
}
const pick = (lib, name) => lib?.[name] ?? lib?.default?.[name]

// ───────────── Estrutura da mensagem ─────────────
function unwrap(message) {
  let current = message
  let viewOnce = false
  for (let i = 0; i < 10; i++) {
    if (!current || typeof current !== 'object') break
    let next = null
    for (const w of WRAPPERS) {
      if (current[w]?.message) {
        if (w.startsWith('viewOnce')) viewOnce = true
        next = current[w].message
        break
      }
    }
    if (!next) break
    current = next
  }
  return { content: current, viewOnce }
}

function findMedia(message) {
  const { content, viewOnce } = unwrap(message)
  if (!content || typeof content !== 'object') return null
  for (const [key, type] of MEDIA_KEYS) {
    const media = content[key]
    if (media) return { media, type, viewOnce: viewOnce || media.viewOnce === true }
  }
  return null
}

function getContextInfo(message) {
  const { content } = unwrap(message)
  if (!content || typeof content !== 'object') return null
  for (const k of Object.keys(content)) {
    const ci = content[k]?.contextInfo
    if (ci && typeof ci === 'object') return ci
  }
  return null
}

function hasKey(k) {
  try { return Buffer.from(k).length > 0 } catch { return false }
}

function canDownload(media) {
  return Boolean(media && hasKey(media.mediaKey) && (media.directPath || media.url))
}

const looksViewOnce = (message) =>
  Object.keys(message || {}).some(k => k.toLowerCase().startsWith('viewonce'))

// ───────────── Cache das visus únicas que chegam ao bot ─────────────
function prune() {
  const limit = Date.now() - CACHE_TTL
  for (const [id, v] of cache) {
    if (v.at < limit) cache.delete(id)
    else break
  }
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value)
}

function remember(msg) {
  try {
    const id = msg?.key?.id
    if (!id || !msg.message) return
    const found = findMedia(msg.message)
    const isVO = Boolean(found?.viewOnce) || looksViewOnce(msg.message)
    if (!isVO) return

    if (found && canDownload(found.media)) {
      cache.set(id, { msg, at: Date.now() })
      prune()
    } else {
      // Diagnóstico: o WhatsApp entregou a visu única sem os dados de download.
      console.warn(`[VIEWONCE] ${id} chegou SEM mediaKey/directPath (estrutura: ${Object.keys(msg.message).join(', ')}). Sem esses dados nenhum código consegue baixar a mídia.`)
    }
  } catch { /* nunca derrubar o bot por causa do cache */ }
}

/** Chame UMA vez depois de criar o socket: require('.../viewonce.js').attach(sock) */
function attach(sock) {
  if (!sock?.ev || attached.has(sock)) return
  attached.add(sock)
  sock.ev.on('messages.upsert', ({ messages }) => {
    for (const m of messages || []) remember(m)
  })
}

// ───────────── Localizar a mídia alvo do comando ─────────────
/**
 * Mídia da mensagem citada.
 * Retorna null (não é resposta) ou { status: 'ok' | 'unavailable' | 'no-media', ... }
 */
function resolveQuoted(info) {
  const ctx = getContextInfo(info?.message)
  const quotedMessage = ctx?.quotedMessage
  if (!quotedMessage) return null

  const id = ctx.stanzaId

  // 1) original completo, guardado quando a mensagem chegou
  const cached = id ? cache.get(id) : null
  if (cached) {
    const f = findMedia(cached.msg.message)
    if (f) return { status: 'ok', source: 'cache', waMessage: cached.msg, media: f.media, type: f.type, viewOnce: true }
  }

  // 2) o que veio no quotedMessage (só serve se tiver dados de download)
  const found = findMedia(quotedMessage)
  if (found && canDownload(found.media)) {
    return {
      status: 'ok',
      source: 'quoted',
      waMessage: {
        key: { remoteJid: info.key?.remoteJid, id, fromMe: false, participant: ctx.participant },
        message: quotedMessage
      },
      media: found.media,
      type: found.type,
      viewOnce: found.viewOnce
    }
  }

  return { status: found || looksViewOnce(quotedMessage) ? 'unavailable' : 'no-media' }
}

/** Mídia enviada na própria mensagem do comando (ex.: foto com legenda !sticker) */
function resolveOwn(info) {
  const found = info?.message ? findMedia(info.message) : null
  if (!found || !canDownload(found.media)) return null
  return { status: 'ok', source: 'own', waMessage: info, media: found.media, type: found.type, viewOnce: found.viewOnce }
}

// ───────────── Download ─────────────
async function downloadMedia(sock, target) {
  const lib = await loadBaileys()
  const downloadMediaMessage = pick(lib, 'downloadMediaMessage')
  const downloadContentFromMessage = pick(lib, 'downloadContentFromMessage')

  let buffer
  try {
    if (typeof downloadMediaMessage !== 'function') throw new Error('downloadMediaMessage indisponível')
    buffer = await downloadMediaMessage(target.waMessage, 'buffer', {}, {
      logger: silentLogger,
      reuploadRequest: (m) => sock.updateMediaMessage(m)
    })
  } catch (err) {
    if (typeof downloadContentFromMessage !== 'function') throw err
    const stream = await downloadContentFromMessage(target.media, target.type)
    const chunks = []
    for await (const c of stream) chunks.push(c)
    buffer = Buffer.concat(chunks)
  }

  if (!buffer?.length) throw new Error('O download retornou uma mídia vazia.')
  return buffer
}

/** JID para onde mandar no privado (prefere o número @s.whatsapp.net a um @lid) */
function pickSender(info) {
  const k = info?.key || {}
  const list = [k.participantPn, k.participantAlt, k.participant, k.remoteJid].filter(Boolean)
  return list.find(j => j.endsWith('@s.whatsapp.net')) || list[0]
}

module.exports = { attach, remember, resolveQuoted, resolveOwn, downloadMedia, pickSender, unwrap, findMedia }
