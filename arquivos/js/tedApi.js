/**
 * Cliente central das APIs usadas pelo TED Bot.
 *
 * Prioridades:
 * - YouTube áudio: Tedzinho play_audio/v5
 * - TikTok: Tedzinho tiktok/v3 e depois a rota padrão
 * - YouTube vídeo: rota ytmp4 usada pelo TED-BOT-V4.5
 *
 * Os plugins do Sheik Knalha usam os métodos locais somente como fallback.
 */

const axios = require('axios')
const fs = require('fs')
const path = require('path')

try { require('dotenv').config() } catch {}

const CONFIG_PATH = path.resolve(__dirname, '../../database/config.json')

let config = {}
try { config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) } catch {}

const TED_API_BASE = String(
  config.TED_API_BASE || process.env.TED_API_BASE || 'https://tedzinho.com.br'
).replace(/\/+$/, '')

const TED_VIDEO_API_BASE = String(
  config.TED_VIDEO_API_BASE || process.env.TED_VIDEO_API_BASE || 'https://systemzone.store'
).replace(/\/+$/, '')

const TED_API_KEY = config.TED_API_KEY || process.env.TED_API_KEY || ''
const ENABLED = config.TED_API_ENABLED === true
  || config.TED_API_ENABLED === 'true'
  || process.env.TED_API_ENABLED === 'true'

const REQUEST_TIMEOUT = Number(
  config.TED_API_TIMEOUT_MS || process.env.TED_API_TIMEOUT_MS || 20000
)

const MEDIA_TIMEOUT = Number(
  config.TED_MEDIA_TIMEOUT_MS || process.env.TED_MEDIA_TIMEOUT_MS || 60000
)

const DEFAULT_MEDIA_LIMIT = 64 * 1024 * 1024

function requireEnabled({ requireKey = true } = {}) {
  if (!ENABLED) {
    throw new Error('API do TED desabilitada. Configure "TED_API_ENABLED": true em database/config.json')
  }
  if (requireKey && !TED_API_KEY) {
    throw new Error('TED_API_KEY não configurada em database/config.json')
  }
}

function decodeApiBody(response) {
  const raw = response?.data
  if (!Buffer.isBuffer(raw) && !(raw instanceof ArrayBuffer)) return raw

  const buffer = Buffer.isBuffer(raw) ? raw : Buffer.from(raw)
  const contentType = String(response?.headers?.['content-type'] || '').toLowerCase()

  if (contentType.includes('json') || contentType.includes('text')) {
    const text = buffer.toString('utf8')
    try { return JSON.parse(text) } catch { return text }
  }

  const first = buffer.subarray(0, 1).toString()
  if (first === '{' || first === '[') {
    try { return JSON.parse(buffer.toString('utf8')) } catch {}
  }

  return buffer
}

async function request(url, params = {}, options = {}) {
  const response = await axios.get(url, {
    params,
    timeout: options.timeout || REQUEST_TIMEOUT,
    responseType: 'arraybuffer',
    maxContentLength: options.maxContentLength || 4 * 1024 * 1024,
    maxBodyLength: options.maxBodyLength || 4 * 1024 * 1024,
    validateStatus: status => status >= 200 && status < 300,
  })
  return decodeApiBody(response)
}

async function tedRequest(endpoint, params = {}, options = {}) {
  requireEnabled()
  return request(`${TED_API_BASE}${endpoint}`, {
    apikey: TED_API_KEY,
    ...params,
  }, options)
}

function valueAtPath(source, fieldPath) {
  return fieldPath.split('.').reduce((value, key) => {
    if (value == null) return undefined
    if (Array.isArray(value) && /^\d+$/.test(key)) return value[Number(key)]
    return value[key]
  }, source)
}

function asHttpUrl(value) {
  if (Array.isArray(value)) {
    for (const item of value) {
      const url = asHttpUrl(item)
      if (url) return url
    }
    return null
  }

  if (value && typeof value === 'object') {
    return asHttpUrl(value.arquivo)
      || asHttpUrl(value.download_url)
      || asHttpUrl(value.download)
      || asHttpUrl(value.audio)
      || asHttpUrl(value.video)
      || asHttpUrl(value.image)
      || asHttpUrl(value.gif)
      || asHttpUrl(value.url)
      || asHttpUrl(value.href)
      || asHttpUrl(value.link)
  }

  if (typeof value !== 'string') return null
  const clean = value.trim()
  return /^https?:\/\//i.test(clean) ? clean : null
}

function findMediaUrl(data, preferredPaths = []) {
  for (const fieldPath of preferredPaths) {
    const url = asHttpUrl(valueAtPath(data, fieldPath))
    if (url) return url
  }
  return null
}

async function downloadMedia(url, maxBytes = DEFAULT_MEDIA_LIMIT) {
  if (!asHttpUrl(url)) throw new Error('A API não retornou uma URL de mídia válida')

  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: MEDIA_TIMEOUT,
    maxContentLength: maxBytes,
    maxBodyLength: maxBytes,
    validateStatus: status => status >= 200 && status < 300,
  })

  const buffer = Buffer.from(response.data)
  if (!buffer.length) throw new Error('A mídia retornada pela API está vazia')
  if (buffer.length > maxBytes) throw new Error('Arquivo muito grande (>64 MB)')
  return buffer
}

async function mediaBufferFromResponse(data, preferredPaths = [], maxBytes = DEFAULT_MEDIA_LIMIT) {
  if (Buffer.isBuffer(data)) {
    if (data.length > maxBytes) throw new Error('Arquivo muito grande (>64 MB)')
    return data
  }

  const url = findMediaUrl(data, preferredPaths)
  if (!url) throw new Error('A API do TED não retornou uma URL de mídia')
  return downloadMedia(url, maxBytes)
}

function resultObject(data) {
  if (!data || typeof data !== 'object' || Buffer.isBuffer(data)) return {}
  return data.resultado || data.result || data.data || data
}

function normalizeYoutubeMeta(result, fallbackTitle) {
  const author = result.author && typeof result.author === 'object'
    ? result.author.name || result.author.nickname
    : result.author

  return {
    title: result.title || result.titulo || fallbackTitle || 'Sem título',
    channel: result.channel || result.canal || result.uploader || author || '—',
    duration: result.timestamp || result.duracao || result.duration?.timestamp || result.duration || null,
    durationSeconds: result.duration?.seconds || result.durationSeconds || null,
    views: result.viewsCount || result.views || result.view_count || null,
    thumbnail: asHttpUrl(result.thumbnail)
      || asHttpUrl(result.thumbnails)
      || asHttpUrl(result.image),
    webpageUrl: asHttpUrl(result.externalUrls?.video)
      || asHttpUrl(result.videoUrl)
      || asHttpUrl(result.webpage_url)
      || asHttpUrl(result.url),
  }
}

async function tedPlay(query) {
  const data = await tedRequest('/api/download/play_audio/v5', { nome_url: query })
  const result = resultObject(data)
  const downloadUrl = findMediaUrl(result, [
    'arquivo',
    'dl_link',
    'download_url',
    'audioUrl',
    'audio',
    'url',
  ])

  if (!downloadUrl) throw new Error('A rota 5 não retornou o áudio')

  return {
    ...normalizeYoutubeMeta(result, query),
    downloadUrl,
    route: 'v5',
    source: 'ted',
  }
}

async function tedYoutubeSearch(query) {
  const data = await tedRequest('/api/pesquisa/youtube', { query })
  const raw = data?.resultado || data?.result || data?.data || []
  const first = Array.isArray(raw) ? raw[0] : raw
  if (!first || typeof first !== 'object') throw new Error('Busca do TED sem resultados')

  return {
    ...normalizeYoutubeMeta(first, query),
    raw: first,
    source: 'ted-search',
  }
}

function extractYoutubeId(value) {
  const match = String(value || '').match(
    /(?:youtube\.com\/(?:watch\?.*v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  )
  return match?.[1] || null
}

async function tedVideo(query) {
  requireEnabled({ requireKey: false })

  const videoId = extractYoutubeId(query)
  const data = await request(`${TED_VIDEO_API_BASE}/api/ytmp4`, videoId
    ? { id: videoId }
    : { text: query })

  if (!data || typeof data !== 'object' || data.status === false) {
    throw new Error('A rota de vídeo usada pelo TED não encontrou o conteúdo')
  }

  const downloadUrl = findMediaUrl(data, [
    'download_vid_url',
    'download_url',
    'video',
    'url',
  ])

  if (!downloadUrl) throw new Error('A API de vídeo não retornou o arquivo')

  return {
    title: data.title || query || 'Sem título',
    channel: data.author || data.channel || '—',
    duration: data.duration || null,
    views: data.views || null,
    thumbnail: asHttpUrl(data.thumb) || asHttpUrl(data.thumbnail),
    webpageUrl: videoId ? `https://www.youtube.com/watch?v=${videoId}` : null,
    downloadUrl,
    route: 'ytmp4',
    source: 'ted-video',
  }
}

async function tedTiktok(url) {
  requireEnabled()

  const routes = [
    {
      endpoint: '/api/download/tiktok/v3',
      route: 'v3',
      paths: ['resultado.videoHD', 'resultado.video_hd', 'resultado.video'],
    },
    {
      endpoint: '/api/download/tiktok',
      route: 'padrão',
      paths: [
        'resultado.video.playAddr.0',
        'resultado.video.playAddr',
        'resultado.video',
      ],
    },
  ]

  const errors = []

  for (const route of routes) {
    try {
      const data = await tedRequest(route.endpoint, { url })
      const result = resultObject(data)
      const downloadUrl = findMediaUrl(data, route.paths)
      if (!downloadUrl) throw new Error('resposta sem vídeo')

      return {
        title: result.desc || result.description || 'Vídeo TikTok',
        author: result.author?.nickname || result.author?.uniqueId || result.author || '—',
        thumbnail: asHttpUrl(result.cover)
          || asHttpUrl(result.originCover)
          || asHttpUrl(result.video?.cover),
        downloadUrl,
        route: route.route,
        source: 'ted',
      }
    } catch (error) {
      errors.push(`${route.route}: ${error.message}`)
    }
  }

  throw new Error(`Rotas do TikTok falharam (${errors.join(' | ')})`)
}

async function tedAttp(texto) {
  return tedRequest('/api/ttp/attp', { texto }, {
    maxContentLength: 16 * 1024 * 1024,
    maxBodyLength: 16 * 1024 * 1024,
  })
}

async function tedTtp(texto) {
  return tedRequest('/api/ttp/ttp', { texto }, {
    maxContentLength: 16 * 1024 * 1024,
    maxBodyLength: 16 * 1024 * 1024,
  })
}

async function tedSticker(imageUrl) {
  return tedRequest('/api/sticker', { url: imageUrl }, {
    maxContentLength: 16 * 1024 * 1024,
    maxBodyLength: 16 * 1024 * 1024,
  })
}

async function tedPinterest(query) {
  return tedRequest('/api/pesquisa/pinterest', { query })
}

async function tedInstagram(url) {
  return tedRequest('/api/download/instagram/v2', { url })
}

async function tedRemoveBg(imageUrl) {
  return tedRequest('/api/removebg', { url: imageUrl }, {
    maxContentLength: 32 * 1024 * 1024,
    maxBodyLength: 32 * 1024 * 1024,
  })
}

async function tedTextoFala(text) {
  return tedRequest('/api/voz/gerar-triplo', { texto: text }, {
    maxContentLength: 16 * 1024 * 1024,
    maxBodyLength: 16 * 1024 * 1024,
  })
}

function isEnabled() {
  return ENABLED
}

module.exports = {
  tedRequest,
  tedSticker,
  tedAttp,
  tedTtp,
  tedPlay,
  tedVideo,
  tedTiktok,
  tedYoutubeSearch,
  tedPinterest,
  tedInstagram,
  tedRemoveBg,
  tedTextoFala,
  downloadMedia,
  findMediaUrl,
  mediaBufferFromResponse,
  isEnabled,
}
