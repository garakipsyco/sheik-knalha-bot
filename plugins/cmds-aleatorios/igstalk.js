module.exports = {
  name: 'igstalk',
  description: 'Consulta perfil público do Instagram',
  category: 'cmds-aleatorios',
  aliases: ['instastalk', 'iginfo', 'instagram'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const username = args[0]?.replace('@', '').trim()

    if (!username) return reply([
      `╔━◈『 *INSTAGRAM STALK* 』◈`,
      `┃`,
      `┃ 𝄞 Informe o @ do perfil!`,
      `┃ 𝄞 Ex: !igstalk wenderlima`,
      `┗━◈`,
    ].join('\n'))

    await reagir('🔍')

    try {
      const apiRes = await fetch(`https://zone.api.br/api/igstalk?username=${encodeURIComponent(username)}`)
      const data   = await apiRes.json()

      if (!data.status || !data.result) {
        return reply('❌ Perfil não encontrado ou privado. Verifique o @ e tente novamente!')
      }

      const r = data.result
      const priv     = r.is_private  ? '🔒 Sim' : '🌐 Não'
      const verified = r.is_verified ? '✅ Sim' : '❌ Não'

      const linhas = [
        `╔━◈『 *INSTAGRAM STALK* 』◈`,
        `┃`,
        `┃ 𝄞 *Username  »* @${r.username}`,
        `┃ 𝄞 *Nome      »* ${r.full_name || 'N/A'}`,
        `┃ 𝄞 *Posts     »* ${r.posts_count || '0'}`,
        `┃ 𝄞 *Seguidores »* ${r.followers || '0'}`,
        `┃ 𝄞 *Seguindo  »* ${r.following || '0'}`,
        `┃ 𝄞 *Privado   »* ${priv}`,
        `┃ 𝄞 *Verificado »* ${verified}`,
      ]

      if (r.biography) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Bio »* ${r.biography}`)
      }

      if (r.ultima_publicacao) {
        const pub = r.ultima_publicacao
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Última publicação*`)
        linhas.push(`┃ 𝄞 *Tipo       »* ${pub.tipo || 'N/A'}`)
        if (pub.legenda) linhas.push(`┃ 𝄞 *Legenda    »* ${pub.legenda}`)
        linhas.push(`┃ 𝄞 *Curtidas   »* ${pub.curtidas || '0'}`)
        linhas.push(`┃ 𝄞 *Comentários »* ${pub.comentarios || '0'}`)
        linhas.push(`┃ 𝄞 *Publicado  »* ${pub.publicado || 'N/A'}`)
      }

      linhas.push(`┗━◈`)

      const texto = linhas.join('\n')

      // Tenta enviar com a foto de perfil
      if (r.profile_pic) {
        try {
          const imgRes    = await fetch(r.profile_pic)
          const imgBuffer = Buffer.from(await imgRes.arrayBuffer())
          return await columbina.sendMessage(from, {
            image: imgBuffer,
            caption: texto,
          }, { quoted: info })
        } catch {}
      }

      await columbina.sendMessage(from, { text: texto }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro ao consultar o perfil: ${err.message}`)
    }
  }
}
