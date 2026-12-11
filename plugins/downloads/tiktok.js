'use strict'

const { ButtonV2 } = require('@systemzero/baileys/lib/MB.cjs')
const ytdlpExec = require('yt-dlp-exec')
const { tedTiktok, isEnabled: tedEnabled } = require('../../arquivos/js/tedApi.js')

async function getInfo(url) {
  if (tedEnabled()) {
    try {
      const d = await tedTiktok(url)
      return { title: d.title || 'Vídeo TikTok', author: d.author || 'TikTok', thumbnail: d.thumbnail }
    } catch {}
  }
  let m = await ytdlpExec(url, { dumpSingleJson:true, noWarnings:true, noPlaylist:true, skipDownload:true, noCheckCertificates:true })
  if (m?.entries?.length) m = m.entries[0]
  return { title: m?.title || m?.description || 'Vídeo TikTok', author: m?.uploader || m?.creator || 'TikTok', thumbnail: m?.thumbnail }
}

module.exports = {
  name: 'tiktok',
  description: 'Mostra TikTok com botões de download',
  category: 'downloads',
  aliases: ['tkk','ttk','tikdown'],

  async execute({ columbina, from, info, q, prefix, config, reply, reagir }) {
    if (!q) return reply(`Exemplo: ${prefix}tiktok https://vm.tiktok.com/...`)
    const url = String(q).trim()
    if (!/^https?:\/\//i.test(url) || !/tiktok\.com/i.test(url)) return reply('❗ Envie um link válido do TikTok.')

    await reagir('🫡')
    try {
      const video = await getInfo(url)
      const msg = new ButtonV2(columbina)
      msg.setTitle(String(video.title).slice(0,100))
      msg.setBody(`✦ ݁˖ Selecione o formato desejado. .✦ ݁˖\n\n👤 ${video.author}`)
      msg.setFooter(`© ${config?.NomeDoBot || 'Sheik Knalha'}`)
      if (video.thumbnail) msg.setThumbnail(video.thumbnail)
      msg.addButton('Baixar Vídeo', `${prefix}tiktok2 ${url} | mp4`)
      msg.addButton('Baixar Áudio', `${prefix}tiktok2 ${url} | mp3`)
      await msg.send(from, { quoted: info })
      await reagir('✅')
    } catch (e) {
      await reagir('❌')
      await reply('❌ Não consegui carregar esse TikTok: ' + e.message)
    }
  },
}
