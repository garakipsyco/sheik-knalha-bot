'use strict'

const axios = require('axios')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const { downloadMedia } = require('../../arquivos/js/tedApi.js')

const API_BASE = 'https://zone.api.br/api/v1'
const SEARCH_URL = 'https://zone.api.br/api/ytsearch'
const API_KEY = process.env.ZONE_API_KEY || 'freekey'
const TEMP_DIR = path.join(process.cwd(), 'temp')

const COOKIES_FILE = process.env.YTDLP_COOKIES
  ? path.resolve(process.env.YTDLP_COOKIES)
  : path.join(process.cwd(), 'database', 'youtube-cookies.txt')

const COOKIES_BROWSER = String(
  process.env.YTDLP_COOKIES_FROM_BROWSER || ''
).trim()

function garantirTemp() {
  if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true })
}

function buildBar(pct, total = 10) {
  const filled = Math.min(Math.round((Math.max(0, pct) / 100) * total), total)
  return '▰'.repeat(filled) + '▱'.repeat(total - filled)
}

function videoId(url = '') {
  const s = String(url)
  return (s.match(/[?&]v=([^&]+)/) || s.match(/youtu\.be\/([^?&/]+)/))?.[1] || ''
}

function erroCurto(value) {
  const s = String(value?.message || value || '').replace(/\s+/g, ' ').trim()
  if (/sign in|login|confirm.*age|age.?restricted/i.test(s)) return 'Esse vídeo exige confirmação de idade/login no YouTube.'
  if (/requested format is not available/i.test(s)) return 'O formato solicitado não está disponível nesse vídeo.'
  if (/private video/i.test(s)) return 'O vídeo é privado.'
  if (/video unavailable/i.test(s)) return 'O vídeo está indisponível.'
  return s.slice(0, 220) || 'Falha desconhecida.'
}

function ehRestricao(s) {
  return /sign in|login|confirm.*age|age.?restricted|private video|video unavailable/i.test(String(s || ''))
}
function ehFormato(s) {
  return /requested format is not available|format.*not available/i.test(String(s || ''))
}

async function criarJob(url, formato, qualidade) {
  const { data } = await axios.get(`${API_BASE}/gyt`, {
    params: { apikey: API_KEY, url, format: formato, quality: qualidade },
    timeout: 20000
  })
  if (!data?.job_id) throw new Error(data?.msg || data?.message || 'Não foi possível criar o job.')
  return data.job_id
}

function acompanharJob(jobId, onUpdate) {
  return new Promise((resolve, reject) => {
    axios.get(`${API_BASE}/gyt-stream`, {
      params: { id: jobId },
      responseType: 'stream',
      timeout: 180000
    }).then(({ data: stream }) => {
      let buffer = '', finished = false

      stream.on('data', chunk => {
        buffer += chunk.toString('utf8')
        let idx
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const bloco = buffer.slice(0, idx)
          buffer = buffer.slice(idx + 2)
          const linha = bloco.split('\n').find(l => l.startsWith('data:'))
          if (!linha) continue

          let evento
          try { evento = JSON.parse(linha.slice(5).trim()) } catch { continue }

          onUpdate?.(evento)
          if (evento.state === 'completed' || evento.state === 'error') {
            finished = true
            stream.destroy()
            resolve(evento)
          }
        }
      })

      stream.on('end', () => {
        if (!finished) reject(new Error('Conexão encerrada antes do job terminar.'))
      })
      stream.on('error', e => { if (!finished) reject(e) })
    }).catch(reject)
  })
}

async function executarJob(url, formato, qualidade, onUpdate) {
  const id = await criarJob(url, formato, qualidade)
  const final = await acompanharJob(id, onUpdate)
  if (final?.state !== 'completed' || !final?.download_url) {
    throw new Error(final?.error || final?.msg || 'Falha ao gerar o download.')
  }
  return final
}

async function buscarAlternativas(titulo, original) {
  if (!titulo) return []
  try {
    const { data } = await axios.get(SEARCH_URL, {
      params: { text: titulo },
      timeout: 20000
    })
    if (data?.status !== 'sucesso' || !Array.isArray(data?.resultados)) return []

    const originalId = videoId(original)
    return data.resultados
      .map(x => ({ url: x.youtube_url || x.url, title: x.title || titulo }))
      .filter(x => x.url)
      .filter(x => !originalId || videoId(x.url) !== originalId)
      .slice(0, 5)
  } catch {
    return []
  }
}

function qualidades(formato, solicitada) {
  return [...new Set(
    (formato === 'mp3'
      ? [solicitada, '128', '192', '320']
      : [solicitada, '360', '480', '720']
    ).filter(Boolean).map(String)
  )]
}

async function tentarApi(urls, formato, qualidade, onUpdate) {
  const qs = qualidades(formato, qualidade)
  let ultimoErro = null

  for (const item of urls) {
    for (const q of qs) {
      try {
        const final = await executarJob(item.url, formato, q, e => onUpdate?.(e, item, q))
        return {
          buffer: await downloadMedia(final.download_url),
          title: final.title || item.title,
          url: item.url,
          source: `Zone API (${q})`
        }
      } catch (e) {
        ultimoErro = e
        const raw = String(e?.message || e)
        console.log(`[GYT][ZONE] ${videoId(item.url)} ${formato}/${q}: ${erroCurto(raw)}`)
        if (ehRestricao(raw)) break
        if (!ehFormato(raw)) break
      }
    }
  }

  throw ultimoErro || new Error('Todas as tentativas da API falharam.')
}

function ffmpegPath() {
  try {
    const p = process.env.FFMPEG_PATH || 'ffmpeg'
    if (p) return p
  } catch {}
  return 'ffmpeg'
}

function ytdlpModule() {
  try { return require('yt-dlp-exec') } catch { return null }
}

function spawnCmd(bin, args, timeout = 180000) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let err = ''
    const timer = setTimeout(() => {
      try { p.kill('SIGKILL') } catch {}
      reject(new Error(`${bin} excedeu o tempo limite.`))
    }, timeout)

    p.stderr.on('data', c => {
      err += c.toString()
      if (err.length > 20000) err = err.slice(-20000)
    })
    p.on('error', e => { clearTimeout(timer); reject(e) })
    p.on('close', code => {
      clearTimeout(timer)
      code === 0 ? resolve() : reject(new Error(err || `${bin} saiu com código ${code}`))
    })
  })
}

async function baixarLocal(url, formato, titulo) {
  garantirTemp()
  const ext = formato === 'mp3' ? 'mp3' : 'mp4'
  const out = path.join(TEMP_DIR, `${Date.now()}_${Math.floor(Math.random()*99999)}.${ext}`)
  const ffmpeg = ffmpegPath()
  const ytdlp = ytdlpModule()

  try {
    if (ytdlp) {
      const opts = {
        output: out,
        noPlaylist: true,
        noWarnings: true,
        noCheckCertificates: true,
        ffmpegLocation: ffmpeg,

        // yt-dlp atual requer runtime JS para parte dos desafios do YouTube.
        // O próprio processo Node do bot é reutilizado.
        jsRuntimes: `node:${process.execPath}`
      }

      // Autenticação opcional para casos em que o YouTube exige login/CAPTCHA.
      // Prioridade:
      // 1) arquivo database/youtube-cookies.txt
      // 2) navegador definido em YTDLP_COOKIES_FROM_BROWSER
      if (fs.existsSync(COOKIES_FILE)) {
        opts.cookies = COOKIES_FILE
      } else if (COOKIES_BROWSER) {
        opts.cookiesFromBrowser = COOKIES_BROWSER
      }

      if (formato === 'mp3') {
        Object.assign(opts, {
          format: 'bestaudio/best',
          extractAudio: true,
          audioFormat: 'mp3',
          audioQuality: '0'
        })
      } else {
        Object.assign(opts, {
          format: 'bestvideo[height<=720]+bestaudio/best[height<=720]/best',
          mergeOutputFormat: 'mp4'
        })
      }

      await ytdlp(url, opts)
    } else {
      const args = [
        '--no-playlist',
        '--no-warnings',
        '--no-check-certificates',
        '--js-runtimes', `node:${process.execPath}`,
        '--ffmpeg-location', ffmpeg,
        '-o', out
      ]

      if (fs.existsSync(COOKIES_FILE)) {
        args.push('--cookies', COOKIES_FILE)
      } else if (COOKIES_BROWSER) {
        args.push('--cookies-from-browser', COOKIES_BROWSER)
      }

      if (formato === 'mp3') {
        args.push('-f','bestaudio/best','-x','--audio-format','mp3','--audio-quality','0')
      } else {
        args.push('-f','bestvideo[height<=720]+bestaudio/best[height<=720]/best','--merge-output-format','mp4')
      }

      args.push(url)
      await spawnCmd('yt-dlp', args)
    }

    if (!fs.existsSync(out)) throw new Error('O yt-dlp não gerou o arquivo.')
    const stat = fs.statSync(out)
    if (!stat.size) throw new Error('Arquivo vazio.')
    if (stat.size > 64 * 1024 * 1024) throw new Error('Arquivo maior que 64 MB.')

    return {
      buffer: fs.readFileSync(out),
      title: titulo || 'YouTube',
      url,
      source: 'yt-dlp local'
    }
  } finally {
    try { if (fs.existsSync(out)) fs.unlinkSync(out) } catch {}
  }
}

async function tentarLocal(urls, formato) {
  let ultimoErro = null
  for (const item of urls) {
    try {
      return await baixarLocal(item.url, formato, item.title)
    } catch (e) {
      ultimoErro = e
      console.log(`[GYT][LOCAL] ${videoId(item.url)}: ${erroCurto(e)}`)
    }
  }
  throw ultimoErro || new Error('Fallback local indisponível.')
}

module.exports = {
  name: 'gyt',
  description: 'Baixa áudio ou vídeo do YouTube com fallback automático',
  category: 'downloads',

  async execute({ columbina, from, info, q, reply, reagir }) {
    const p = String(q || '').split('|').map(x => x.trim())
    const url = p[0]
    const formato = String(p[1] || 'mp3').toLowerCase()
    const qualidade = p[2] || (formato === 'mp3' ? '128' : '360')
    const titulo = p.slice(3).join(' | ').trim()

    if (!url || !/^https?:\/\//i.test(url)) {
      return reply('Exemplo: !gyt https://youtube.com/watch?v=xxxx | mp3')
    }
    if (!['mp3','mp4'].includes(formato)) {
      return reply('❌ Formato inválido. Use mp3 ou mp4.')
    }

    await reagir('⏳')
    let aviso = null
    let ultimoPct = -1

    try {
      aviso = await columbina.sendMessage(from, {
        text: `⏳ *Preparando ${formato === 'mp3' ? 'áudio' : 'vídeo'}...*\n\n${buildBar(0)} 0%`
      })

      const update = async (pct, texto) => {
        pct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)))
        if (pct !== 100 && Math.abs(pct - ultimoPct) < 4) return
        ultimoPct = pct
        if (!aviso?.key) return
        await columbina.sendMessage(from, {
          text: `⏳ *${texto}*\n\n${buildBar(pct)} ${pct}%`,
          edit: aviso.key
        }).catch(() => {})
      }

      const alternativas = await buscarAlternativas(titulo, url)
      const urls = [{ url, title: titulo || 'YouTube' }, ...alternativas]

      let resultado
      let erroZone = null

      try {
        resultado = await tentarApi(urls, formato, qualidade, e => {
          update(e?.progress || 0, e?.title ? String(e.title).slice(0,55) : 'Baixando pela Zone...')
        })
      } catch (e) {
        erroZone = e
        await update(35, 'API falhou; tentando fallback local...')
        resultado = await tentarLocal(urls, formato)
      }

      if (!resultado?.buffer?.length) throw new Error('Nenhum arquivo válido foi obtido.')

      await update(100, 'Download concluído!')

      if (formato === 'mp3') {
        await columbina.sendMessage(from, {
          audio: resultado.buffer,
          mimetype: 'audio/mpeg',
          ptt: false
        }, { quoted: info })
      } else {
        await columbina.sendMessage(from, {
          video: resultado.buffer,
          caption: `🎬 *${resultado.title || titulo || ''}*`,
          mimetype: 'video/mp4'
        }, { quoted: info })
      }

      console.log(`[GYT] Sucesso via ${resultado.source} | ${formato} | ${videoId(resultado.url)}`)
      if (erroZone) console.log(`[GYT] Zone falhou antes do fallback: ${erroCurto(erroZone)}`)
      await reagir('✅')
    } catch (e) {
      console.error('[GYT][FINAL]', String(e?.message || e))
      if (aviso?.key) {
        await columbina.sendMessage(from, {
          text: `❌ *Download falhou*\n\n${erroCurto(e)}`,
          edit: aviso.key
        }).catch(() => {})
      }
      await reagir('❌')
      const antiBot = /confirm.*bot|sign in|login/i.test(String(e?.message || e))

      await reply(
        antiBot
          ? '❌ O YouTube bloqueou o download automático neste vídeo.\n' +
            'Configure cookies do YouTube para o fallback local e tente novamente.'
          : `❌ Não consegui baixar.\nMotivo: ${erroCurto(e)}`
      )
    }
  }
}
