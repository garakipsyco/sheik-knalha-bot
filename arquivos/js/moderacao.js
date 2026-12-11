// Moderação de conteúdo do Sheik Knalha.
// A análise de links considera somente campos textuais/legendas de mensagens.
// A classificação de mídia considera apenas a estrutura real da mensagem recebida.

const LINK_RE = /(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"'`]+|(?:(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+[\p{L}]{2,}|(?:\d{1,3}\.){3}\d{1,3})(?::\d{2,5})?(?:\/[^\s<>"'`]*)?/iu

function contemLink(texto) {
  return LINK_RE.test(String(texto || ''))
}

// Comandos que aceitam URL como argumento. A exceção só é aplicada quando
// o comando aparece no início da mensagem e há um link depois dele.
const COMANDOS_COM_LINK = new Set([
  'ig', 'instagram', 'insta',
  'tiktok', 'tkk', 'ttk', 'tikdown',
  'ig2', 'tiktok2',
  'play', 'musica', 'song', 'yt', 'play2', 'gyt', 'video'
])

function ehComandoComLink(texto, prefixo = '!') {
  const mensagem = String(texto || '').trim()
  const prefix = String(prefixo || '!')
  if (!mensagem || !prefix) return false

  const escaparRegex = valor => valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const prefixoSeguro = escaparRegex(prefix)
  const comandoRegex = new RegExp(`^${prefixoSeguro}([\\p{L}\\p{N}_-]+)(?:\\s+|\\s*[=:]\\s*)`, 'iu')
  const match = mensagem.match(comandoRegex)
  if (!match || !COMANDOS_COM_LINK.has(match[1].toLowerCase())) return false

  const argumento = mensagem.slice(match[0].length)
  return contemLink(argumento)
}

function extrairTextoParaModeracao(message) {
  if (!message || typeof message !== 'object') return ''

  const partes = []
  const visitado = new Set()
  const camposTexto = /^(conversation|text|caption|title|description)$/i

  function percorrer(obj, depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 6 || visitado.has(obj)) return
    visitado.add(obj)

    for (const [key, value] of Object.entries(obj)) {
      // Nunca inspecionar mensagens citadas/encaminhadas como se fossem
      // conteúdo enviado pela mensagem atual.
      if (/^(quotedMessage|quotedMessageV2|quotedMessageV3)$/i.test(key)) continue

      if (typeof value === 'string' && camposTexto.test(key)) {
        partes.push(value)
        continue
      }

      if (value && typeof value === 'object' && !Buffer.isBuffer(value) && !ArrayBuffer.isView(value)) {
        percorrer(value, depth + 1)
      }
    }
  }

  percorrer(message)
  return partes.join('\n')
}

function unwrapMessage(message) {
  let current = message
  let viewOnce = false
  let depth = 0

  while (current && typeof current === 'object' && depth++ < 8) {
    if (current.ephemeralMessage?.message) {
      current = current.ephemeralMessage.message
      continue
    }

    if (current.viewOnceMessage?.message) {
      viewOnce = true
      current = current.viewOnceMessage.message
      continue
    }

    if (current.viewOnceMessageV2?.message) {
      viewOnce = true
      current = current.viewOnceMessageV2.message
      continue
    }

    if (current.viewOnceMessageV2Extension?.message) {
      viewOnce = true
      current = current.viewOnceMessageV2Extension.message
      continue
    }

    // Wrapper usado pelo WhatsApp para documentos com legenda.
    if (current.documentWithCaptionMessage?.message) {
      current = current.documentWithCaptionMessage.message
      continue
    }

    break
  }

  return { message: current || {}, viewOnce }
}

function classificarMidia(message) {
  const { message: unwrapped, viewOnce } = unwrapMessage(message)
  const tipo = Object.keys(unwrapped || {})[0] || ''

  if (viewOnce && tipo === 'imageMessage') {
    return { acao: 'permitir-view-once', tipo }
  }

  if (tipo === 'imageMessage') {
    return { acao: 'bloquear-foto-comum', tipo }
  }

  if (['stickerMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'gifMessage'].includes(tipo)) {
    return { acao: 'permitir', tipo }
  }

  return { acao: 'ignorar', tipo }
}

module.exports = {
  contemLink,
  ehComandoComLink,
  extrairTextoParaModeracao,
  unwrapMessage,
  classificarMidia
}
