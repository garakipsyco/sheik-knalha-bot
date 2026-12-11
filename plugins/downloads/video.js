const ytSearch = require('yt-search')
const ytdlpExec = require('yt-dlp-exec')
const ffmpegPath = (process.env.FFMPEG_PATH || 'ffmpeg')
const fs = require('fs')
const { getRandom } = require('../../arquivos/js/exports.js')
const {
  tedVideo,
  downloadMedia,
  isEnabled: tedEnabled,
} = require('../../arquivos/js/tedApi.js')

function fmtNum(n) {
  if (!n || isNaN(n)) return '—'
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + 'B'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K'
  return String(n)
}

function fmtSecs(secs) {
  if (typeof secs === 'string' && secs.includes(':')) return secs
  if (!secs || isNaN(secs)) return '—'
  const s = Math.floor(Number(secs))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
  return `${m}:${String(ss).padStart(2, '0')}`
}

function fmtDate(raw) {
  if (!raw || String(raw).length < 8) return '—'
  const value = String(raw)
  return `${value.slice(0, 4)}/${value.slice(4, 6)}/${value.slice(6, 8)}`
}

function bestThumb(info) {
  if (Array.isArray(info.thumbnails) && info.thumbnails.length) {
    const hd = info.thumbnails
      .filter(item => item.url && item.width)
      .sort((a, b) => b.width - a.width)
    if (hd.length) return hd[0].url
  }
  return info.thumbnail || null
}

function buildBar(step, total = 14) {
  const filled = Math.min(step, total)
  return '▓'.repeat(filled) + '░'.repeat(total - filled)
}

async function progressBar(columbina, from, label, totalSteps = 14, intervalMs = 2000) {
  const sent = await columbina.sendMessage(from, {
    text: `${label}\n\n${buildBar(0)} 0%\n_Preparando..._`,
  })
  const key = sent?.key
  let step = 0
  let stopped = false

  const phases = [
    'Consultando a API usada pelo TED...',
    'Selecionando qualidade...',
    'Baixando o vídeo...',
    'Finalizando arquivo...',
  ]

  const timer = setInterval(async () => {
    if (stopped || step >= totalSteps - 1) return
    step++
    const pct = Math.round((step / totalSteps) * 100)
    const phase = phases[Math.floor((step / totalSteps) * phases.length)] || phases.at(-1)
    try {
      await columbina.sendMessage(from, {
        text: `${label}\n\n${buildBar(step, totalSteps)} ${pct}%\n_${phase}_`,
        edit: key,
      })
    } catch {}
  }, intervalMs)

  return {
    complete: async (msg = '✅ Download concluído!') => {
      stopped = true
      clearInterval(timer)
      try {
        await columbina.sendMessage(from, {
          text: `${label}\n\n${buildBar(totalSteps, totalSteps)} 100%\n_${msg}_`,
          edit: key,
        })
      } catch {}
    },
    fail: async (msg = '❌ Falha no download') => {
      stopped = true
      clearInterval(timer)
      try {
        await columbina.sendMessage(from, {
          text: `${label}\n\n❌ ${msg}`,
          edit: key,
        })
      } catch {}
    },
  }
}

async function getLocalMeta(query) {
  const isUrl = /^https?:\/\//i.test(query)

  if (!isUrl) {
    try {
      const res = await ytSearch(query)
      const video = res?.videos?.[0]
      if (video) {
        return {
          _source: 'yt-search local',
          title: video.title,
          thumbnail: video.thumbnail,
          thumbnails: [],
          duration: video.duration?.seconds,
          view_count: video.views,
          like_count: null,
          uploader: video.author?.name,
          upload_date: null,
          webpage_url: video.url,
        }
      }
    } catch {}
  }

  const target = isUrl ? query : `ytsearch1:${query}`
  let meta = await ytdlpExec(target, {
    dumpSingleJson: true,
    noWarnings: true,
    noPlaylist: true,
    skipDownload: true,
    noCheckCertificates: true,
  })
  if (meta?.entries?.length > 0) meta = meta.entries[0]
  if (meta) meta._source = 'yt-dlp local'
  return meta
}

function cardFromTed(data) {
  return {
    title: data.title,
    channel: data.channel,
    duration: data.duration,
    views: data.views,
    likes: null,
    date: null,
    thumbnail: data.thumbnail,
    source: 'API de vídeo usada pelo TED',
  }
}

function cardFromLocal(meta) {
  return {
    title: meta.title,
    channel: meta.uploader || meta.channel || '—',
    duration: meta.duration,
    views: meta.view_count,
    likes: meta.like_count,
    date: meta.upload_date,
    thumbnail: bestThumb(meta),
    source: meta._source || 'fallback local',
  }
}

async function sendCard({ columbina, from, info, reply, card }) {
  const caption = [
    `🎬 *${card.title}*`,
    '',
    '╭─ SHEIK KNALHA',
    '│',
    `├ 🎬 ${card.channel || '—'}`,
    `├ ⏱️ ${fmtSecs(card.duration)}`,
    `├ 👁️ ${fmtNum(card.views)}`,
    `├ 👍 ${fmtNum(card.likes)}`,
    `├ 📅 ${fmtDate(card.date)}`,
    `╰ 📡 ${card.source}`,
  ].join('\n')

  if (card.thumbnail) {
    try {
      await columbina.sendMessage(from, {
        image: { url: card.thumbnail },
        caption,
      }, { quoted: info })
      return
    } catch {}
  }
  await reply(caption)
}

module.exports = {
  name: 'video',
  description: 'Baixa vídeos priorizando a API usada pelo TED Bot',
  category: 'downloads',
  aliases: ['vid', 'playvid', 'ytv'],

  async execute({ columbina, from, info, q, reply, reagir }) {
    if (!q) return reply('❗ Informe o nome ou link do vídeo!\nEx: !video Never Gonna Give You Up')
    await reagir('⏳')

    const out = getRandom('.mp4')
    let bar = null
    let videoBuffer = null
    let cardSent = false
    let apiError = null
    let title = q

    try {
      // Método principal: mesma rota ytmp4 usada pelo TED-BOT-V4.5.
      if (tedEnabled()) {
        bar = await progressBar(columbina, from, `🎬 *${q.slice(0, 40)}* · API`)
        try {
          const ted = await tedVideo(q)
          title = ted.title
          await sendCard({
            columbina,
            from,
            info,
            reply,
            card: cardFromTed(ted),
          })
          cardSent = true
          videoBuffer = await downloadMedia(ted.downloadUrl)
          await bar.complete('Vídeo obtido pela API usada pelo TED!')
        } catch (error) {
          apiError = error
          await bar.fail('API indisponível. Ativando fallback local...')
          bar = null
        }
      }

      // Fallback: yt-search para busca e yt-dlp para baixar.
      if (!videoBuffer) {
        const meta = await getLocalMeta(q)
        if (!meta?.title) throw new Error('Vídeo não encontrado no fallback local')
        title = meta.title

        if (!cardSent) {
          await sendCard({
            columbina,
            from,
            info,
            reply,
            card: cardFromLocal(meta),
          })
        }

        bar = await progressBar(columbina, from, `🎬 *${title.slice(0, 40)}* · local`)
        const dlUrl = meta.webpage_url || meta.original_url || `ytsearch1:${q}`

        await ytdlpExec(dlUrl, {
          output: out,
          noPlaylist: true,
          ffmpegLocation: ffmpegPath,
          format: 'mp4[height<=480]/bestvideo[height<=480]+bestaudio/best[height<=480]',
          mergeOutputFormat: 'mp4',
          noCheckCertificates: true,
        })

        if (!fs.existsSync(out)) throw new Error('Arquivo não gerado pelo yt-dlp')
        if (fs.statSync(out).size > 64 * 1024 * 1024) {
          fs.unlinkSync(out)
          throw new Error('Arquivo muito grande (>64 MB)')
        }

        videoBuffer = fs.readFileSync(out)
        await bar.complete('Vídeo obtido pelo fallback local!')
      }

      await reagir('✅')
      await columbina.sendMessage(from, {
        video: videoBuffer,
        caption: `🎬 *${title}*`,
        mimetype: 'video/mp4',
      }, { quoted: info })
    } catch (error) {
      const reason = apiError
        ? `${error.message} | API: ${apiError.message}`
        : error.message
      if (bar) await bar.fail(reason)
      await reagir('❌')
      await reply(`❌ Não consegui baixar: ${reason}`)
    } finally {
      try { if (fs.existsSync(out)) fs.unlinkSync(out) } catch {}
    }
  },
}
