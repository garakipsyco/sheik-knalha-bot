'use strict'

const fs = require('fs')
const { execFile } = require('child_process')
const { promisify } = require('util')
const ytdlpExec = require('yt-dlp-exec')
const ffmpegPath = (process.env.FFMPEG_PATH || 'ffmpeg')
const { getRandom } = require('../../arquivos/js/exports.js')
const {
  tedTiktok,
  downloadMedia,
  isEnabled: tedEnabled
} = require('../../arquivos/js/tedApi.js')

const execFileAsync = promisify(execFile)

function bar(pct, total = 14) {
  const n = Math.min(Math.round((pct / 100) * total), total)
  return '▓'.repeat(n) + '░'.repeat(total - n)
}

async function edit(sock, from, key, pct, phase) {
  try {
    await sock.sendMessage(from, {
      text: `🎵 *TikTok Download*\n\n${bar(pct)} ${pct}%\n_${phase}_`,
      edit: key
    })
  } catch {}
}

async function baixarPelaTed(url) {
  if (!tedEnabled()) return null

  const data = await tedTiktok(url)
  if (!data?.downloadUrl) {
    throw new Error('A API TED não retornou o arquivo do TikTok.')
  }

  const buffer = await downloadMedia(data.downloadUrl)

  return {
    buffer,
    title: data.title || 'TikTok',
    author: data.author || 'TikTok',
    route: data.route
  }
}

async function converterVideoParaMp3(videoBuffer, videoTemp, audioTemp) {
  fs.writeFileSync(videoTemp, videoBuffer)

  await execFileAsync(ffmpegPath, [
    '-y',
    '-i', videoTemp,
    '-vn',
    '-acodec', 'libmp3lame',
    '-b:a', '192k',
    audioTemp
  ], {
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024
  })

  if (!fs.existsSync(audioTemp)) {
    throw new Error('O FFmpeg não gerou o MP3.')
  }

  return fs.readFileSync(audioTemp)
}

async function fallbackYtdlp(url, formato, arquivo) {
  const opts = {
    output: arquivo,
    noPlaylist: true,
    ffmpegLocation: ffmpegPath,
    noCheckCertificates: true
  }

  if (formato === 'mp3') {
    Object.assign(opts, {
      extractAudio: true,
      audioFormat: 'mp3',
      audioQuality: '0'
    })
  } else {
    Object.assign(opts, {
      format: 'mp4/best[height<=720]/best',
      mergeOutputFormat: 'mp4'
    })
  }

  await ytdlpExec(url, opts)

  if (!fs.existsSync(arquivo)) {
    throw new Error('Arquivo não gerado pelo fallback local.')
  }

  if (fs.statSync(arquivo).size > 64 * 1024 * 1024) {
    throw new Error('Arquivo muito grande (>64 MB).')
  }

  return fs.readFileSync(arquivo)
}

module.exports = {
  name: 'tiktok2',
  description: 'Baixa áudio ou vídeo selecionado no !tiktok',
  category: 'downloads',

  async execute({ columbina, from, info, q, reply, reagir }) {
    const partes = String(q || '')
      .split('|')
      .map(x => x.trim())
      .filter(Boolean)

    const url = partes[0]
    const formato = String(partes[1] || 'mp4').toLowerCase()

    if (!url || !/^https?:\/\//i.test(url) || !/tiktok\.com/i.test(url)) {
      return reply('❌ Link do TikTok inválido.')
    }

    if (!['mp3', 'mp4'].includes(formato)) {
      return reply('❌ Formato inválido.')
    }

    const arquivoFallback = getRandom(formato === 'mp3' ? '.mp3' : '.mp4')
    const videoTemp = getRandom('.mp4')
    const audioTemp = getRandom('.mp3')

    let aviso = null
    let erroTed = null

    await reagir('⏳')

    try {
      aviso = await columbina.sendMessage(from, {
        text: `🎵 *TikTok Download*\n\n${bar(0)} 0%\n_Preparando..._`
      })

      await edit(
        columbina,
        from,
        aviso.key,
        15,
        'Obtendo informações...'
      )

      let buffer = null
      let titulo = 'TikTok'
      let autor = 'TikTok'

      // =========================================================
      // MÉTODO PRINCIPAL: TED API
      // Serve tanto para vídeo quanto para áudio.
      // Para áudio, baixa o MP4 pela TED e extrai o som com FFmpeg.
      // =========================================================
      if (tedEnabled()) {
        try {
          await edit(
            columbina,
            from,
            aviso.key,
            35,
            'Baixando pela API do TED...'
          )

          const ted = await baixarPelaTed(url)

          titulo = ted.title
          autor = ted.author

          if (formato === 'mp3') {
            await edit(
              columbina,
              from,
              aviso.key,
              60,
              'Extraindo o áudio com FFmpeg...'
            )

            buffer = await converterVideoParaMp3(
              ted.buffer,
              videoTemp,
              audioTemp
            )
          } else {
            buffer = ted.buffer
          }
        } catch (error) {
          erroTed = error
        }
      }

      // =========================================================
      // FALLBACK: yt-dlp
      // Só é usado se a TED não funcionar.
      // =========================================================
      if (!buffer) {
        await edit(
          columbina,
          from,
          aviso.key,
          55,
          erroTed
            ? 'TED indisponível. Tentando fallback local...'
            : 'Tentando fallback local...'
        )

        try {
          buffer = await fallbackYtdlp(url, formato, arquivoFallback)
        } catch (fallbackError) {
          const detalhes = erroTed
            ? `TED: ${erroTed.message} | yt-dlp: ${fallbackError.message}`
            : fallbackError.message

          throw new Error(detalhes)
        }
      }

      await edit(
        columbina,
        from,
        aviso.key,
        90,
        'Enviando arquivo...'
      )

      if (formato === 'mp3') {
        await columbina.sendMessage(from, {
          audio: buffer,
          mimetype: 'audio/mpeg',
          ptt: false
        }, { quoted: info })
      } else {
        await columbina.sendMessage(from, {
          video: buffer,
          mimetype: 'video/mp4',
          caption: `🎬 *${titulo}*\n👤 ${autor}`
        }, { quoted: info })
      }

      await edit(
        columbina,
        from,
        aviso.key,
        100,
        '✅ Download concluído!'
      )

      await reagir('✅')
    } catch (error) {
      console.error('[TIKTOK2 ERROR]', error)

      await reagir('❌')

      if (aviso?.key) {
        await columbina.sendMessage(from, {
          text: `🎵 *TikTok Download*\n\n❌ ${error.message}`,
          edit: aviso.key
        }).catch(() => {})
      }

      await reply('❌ Não consegui baixar: ' + error.message)
    } finally {
      for (const file of [
        arquivoFallback,
        videoTemp,
        audioTemp
      ]) {
        try {
          if (fs.existsSync(file)) fs.unlinkSync(file)
        } catch {}
      }
    }
  }
}
