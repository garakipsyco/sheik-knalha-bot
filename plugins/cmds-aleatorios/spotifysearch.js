module.exports = {
  name: 'spotifysearch',
  description: 'Pesquisa músicas ou playlists no Spotify',
  category: 'cmds-aleatorios',
  aliases: ['spotify', 'spfy', 'spotifyplaylist', 'spotifymusica'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    // Uso: !spotifysearch <termo>           → busca música (padrão)
    //      !spotifysearch playlist <termo>  → busca playlist
    if (!args[0]) return reply([
      `╔━◈『 *SPOTIFY SEARCH* 』◈`,
      `┃`,
      `┃ 𝄞 Como usar:`,
      `┃ 𝄞 *Música   »* !spotifysearch <nome>`,
      `┃ 𝄞 *Playlist »* !spotifysearch playlist <nome>`,
      `┃`,
      `┃ 𝄞 Ex: !spotifysearch tuto`,
      `┃ 𝄞 Ex: !spotifysearch playlist mc tuto`,
      `┗━◈`,
    ].join('\n'))

    let type = 'track'
    let query = args.join(' ').trim()

    if (args[0].toLowerCase() === 'playlist') {
      type = 'playlist'
      query = args.slice(1).join(' ').trim()
    }

    if (!query) return reply('❌ Informe o nome para pesquisar!')

    await reagir('🎵')

    try {
      const apiRes = await fetch(
        `https://zone.api.br/api/search/spotify?q=${encodeURIComponent(query)}&type=${type}&limit=5`
      )
      const data = await apiRes.json()

      if (!data.status || !data.result || data.result.length === 0) {
        return reply(`❌ Nenhum resultado encontrado para *${query}*!`)
      }

      const tipoLabel = type === 'playlist' ? '🎧 PLAYLIST' : '🎵 MÚSICA'
      const linhas = [
        `╔━◈『 *SPOTIFY SEARCH* 』◈`,
        `┃ 𝄞 *Tipo   »* ${tipoLabel}`,
        `┃ 𝄞 *Busca  »* ${query}`,
        `┃ 𝄞 *Total  »* ${data.total ?? data.result.length} resultados`,
        `┃`,
      ]

      data.result.forEach((item, i) => {
        linhas.push(`┃ *${i + 1}.* ${item.title || item.name || 'N/A'}`)

        // Campos de música
        if (item.artist)   linhas.push(`┃    🎤 ${item.artist}`)
        if (item.album)    linhas.push(`┃    💿 ${item.album}`)
        if (item.duration) linhas.push(`┃    ⏱ ${item.duration}`)

        // Campos de playlist
        if (item.owner)    linhas.push(`┃    👤 ${item.owner}`)
        if (item.description && item.description.trim()) {
          const desc = item.description.replace(/&#x27;/g, "'").slice(0, 60)
          linhas.push(`┃    📝 ${desc}${item.description.length > 60 ? '...' : ''}`)
        }

        linhas.push(`┃    🔗 ${item.url}`)

        if (i < data.result.length - 1) linhas.push(`┃`)
      })

      linhas.push(`┗━◈`)

      const texto = linhas.join('\n')

      // Envia capa do primeiro resultado como thumbnail
      const thumb = data.result[0]?.thumb || data.result[0]?.cover
      if (thumb) {
        try {
          const imgRes    = await fetch(thumb)
          const imgBuffer = Buffer.from(await imgRes.arrayBuffer())
          return await columbina.sendMessage(from, {
            image: imgBuffer,
            caption: texto,
          }, { quoted: info })
        } catch {}
      }

      await columbina.sendMessage(from, { text: texto }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro ao pesquisar no Spotify: ${err.message}`)
    }
  }
}
