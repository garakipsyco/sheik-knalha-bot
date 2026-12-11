const axios = require('axios')
const fs = require('fs/promises')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')

const API_URL = 'https://zone.api.br/api/V2/instagram'
const API_KEY = process.env.INSTAGRAM_API_KEY || 'garakigg'

function executarFfmpeg(entrada, saida) {
  return new Promise((resolve, reject) => {
    const processo = spawn('ffmpeg', [
      '-y',
      '-i', entrada,
      '-vn',
      '-c:a', 'libmp3lame',
      '-b:a', '128k',
      saida,
    ], { windowsHide: true })

    let erro = ''
    processo.stderr.on('data', chunk => { erro += chunk.toString() })
    processo.on('error', reject)
    processo.on('close', codigo => {
      if (codigo === 0) return resolve()
      reject(new Error(`FFmpeg encerrou com código ${codigo}: ${erro.slice(-500)}`))
    })
  })
}

async function baixarMidia(url) {
  const resposta = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 120000,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    validateStatus: status => status >= 200 && status < 300,
  })

  return {
    buffer: Buffer.from(resposta.data),
    contentType: String(resposta.headers?.['content-type'] || '').split(';')[0].trim().toLowerCase(),
  }
}

function identificarConteudo(buffer, contentType = '') {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return 'desconhecido'

  if (contentType.startsWith('video/')) return 'video'
  if (contentType.startsWith('image/')) return 'imagem'

  // Assinaturas comuns de imagens.
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'imagem'
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'imagem'
  if (['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))) return 'imagem'
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'imagem'

  // MP4/MOV e outros contêineres ISO-BMFF. AVIF/HEIC são imagens, não vídeos.
  if (buffer.toString('ascii', 4, 8) === 'ftyp') {
    const marca = buffer.toString('ascii', 8, 12).toLowerCase()
    if (['avif', 'avis', 'heic', 'heix', 'mif1', 'msf1'].includes(marca)) return 'imagem'
    return 'video'
  }

  // WebM/Matroska e AVI.
  if (buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'video'
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'AVI ') return 'video'

  return 'desconhecido'
}

function pareceReelDoInstagram(url) {
  return /instagram\.com\/(?:reel|reels)\//i.test(url)
}

function validarVideo(data, url, buffer, contentType) {
  const tipoApi = String(
    data?.type || data?.media_type || data?.mediaType || data?.contentType || ''
  ).toLowerCase()
  const conteudo = identificarConteudo(buffer, contentType)

  // O conteúdo baixado prevalece: impede que uma miniatura seja enviada como vídeo.
  if (conteudo === 'imagem') return false
  if (conteudo === 'video') return true

  // Algumas respostas da API omitem ou nomeiam o tipo de forma diferente.
  if (/video|reel|clip|mp4|mov/.test(tipoApi)) return true

  // A URL /reel/ é um indicador de vídeo quando a API não informa o tipo.
  return pareceReelDoInstagram(url)
}

async function converterParaMp3(buffer) {
  const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const entrada = path.join(os.tmpdir(), `ig-${id}.media`)
  const saida = path.join(os.tmpdir(), `ig-${id}.mp3`)

  try {
    await fs.writeFile(entrada, buffer)
    await executarFfmpeg(entrada, saida)
    return await fs.readFile(saida)
  } finally {
    await Promise.allSettled([fs.unlink(entrada), fs.unlink(saida)])
  }
}

function montarLegenda(data, url) {
  const autor = data.author?.name || data.author?.username

  return [
    '╔━᳀『 *ɪɴsᴛᴀɢʀᴀᴍ* 』═᳀',
    autor ? `⌬ *Autor:* ${autor}` : '',
    data.stats?.likes != null ? `⌬ *Likes:* ${data.stats.likes}` : '',
    data.stats?.comments != null ? `⌬ *Comentários:* ${data.stats.comments}` : '',
    data.stats?.views != null ? `⌬ *Visualizações:* ${data.stats.views}` : '',
    data.uploadAt ? `⌬ *Publicado:* ${data.uploadAt}` : '',
    data.caption ? `\n*📝 Legenda:* ${data.caption}` : '',
    `\n*Link:* ${url}`,
  ].filter(Boolean).join('\n')
}

function mensagemErro(data) {
  return data?.error || data?.msg || 'A API não retornou nenhuma mídia.'
}

function extrairUrlMidia(item) {
  if (typeof item === 'string') return item
  if (item && typeof item === 'object') {
    return item.url || item.download_url || item.download || item.src || item.video || null
  }
  return null
}

module.exports = {
  name: 'ig2',
  description: 'Baixa áudio ou vídeo do Instagram',
  category: 'downloads',

  async execute({ columbina, from, info, q, prefix, reply, reagir }) {
    const partes = (q || '').split('|').map(item => item.trim())
    const url = partes[0]
    const formato = (partes[1] || 'mp4').toLowerCase()

    if (!url || !/^https?:\/\/(?:www\.)?instagram\.com\//i.test(url)) {
      return reply(`Exemplo: ${prefix}ig2 https://instagram.com/reel/xxxxx | mp3`)
    }

    if (!['mp3', 'mp4'].includes(formato)) {
      return reply('Formato inválido. Use mp3 ou mp4.')
    }

    await reagir('⏳')

    let aviso = null

    try {
      aviso = await columbina.sendMessage(from, {
        text: '⏳ Preparando mídia do Instagram...',
      }, { quoted: info })

      const { data } = await axios.get(API_URL, {
        params: { apikey: API_KEY, url },
        timeout: 30000,
      })

      const itensMidia = Array.isArray(data?.media) ? data.media : []
      const primeiraMidia = extrairUrlMidia(itensMidia[0])

      if (!data?.status || !primeiraMidia) {
        throw new Error(mensagemErro(data))
      }

      // Baixa uma única vez e valida o arquivo real, não apenas data.type.
      const { buffer, contentType } = await baixarMidia(primeiraMidia)
      const conteudo = identificarConteudo(buffer, contentType)
      const isVideo = validarVideo(data, url, buffer, contentType)

      console.log('[IG2 MEDIA CHECK]', {
        apiType: data.type || data.media_type || data.mediaType || 'não informado',
        contentType: contentType || 'não informado',
        detected: conteudo,
        instagramReelUrl: pareceReelDoInstagram(url),
        bytes: buffer.length,
      })

      if (!isVideo) {
        throw new Error('A mídia retornada pela API é uma imagem ou não pôde ser identificada como vídeo.')
      }

      const legenda = montarLegenda(data, url)

      if (formato === 'mp3') {
        const audio = await converterParaMp3(buffer)

        await columbina.sendMessage(from, {
          audio,
          mimetype: 'audio/mpeg',
          fileName: 'instagram.mp3',
          ptt: false,
        }, { quoted: info })
      } else {
        await columbina.sendMessage(from, {
          video: buffer,
          mimetype: contentType.startsWith('video/') ? contentType : 'video/mp4',
          fileName: 'instagram.mp4',
          caption: legenda,
        }, { quoted: info })
      }

      if (aviso?.key) {
        await columbina.sendMessage(from, {
          text: '✅ Download concluído!',
          edit: aviso.key,
        }).catch(() => {})
      }

      await reagir('✅')
    } catch (e) {
      console.error('[IG2 ERROR]', e?.response?.data || e.message)
      await reagir('❌')

      const erro = e?.response?.data?.error || e?.response?.data?.msg || e.message

      if (aviso?.key) {
        await columbina.sendMessage(from, {
          text: `❌ Não consegui baixar: ${erro}`,
          edit: aviso.key,
        }).catch(() => {})
      } else {
        await reply('❌ Não consegui baixar: ' + erro)
      }
    }
  },
}
