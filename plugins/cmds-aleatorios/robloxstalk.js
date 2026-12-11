module.exports = {
  name: 'robloxstalk',
  description: 'Consulta perfil público do Roblox',
  category: 'cmds-aleatorios',
  aliases: ['roblox', 'rbxstalk', 'rbxinfo'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const username = args[0]?.replace('@', '').trim()

    if (!username) return reply([
      `╔━◈『 *ROBLOX STALK* 』◈`,
      `┃`,
      `┃ 𝄞 Informe o username do perfil!`,
      `┃ 𝄞 Ex: !robloxstalk kngaraki`,
      `┗━◈`,
    ].join('\n'))

    await reagir('🔍')

    try {
      const apiRes = await fetch(`https://zone.api.br/api/search/roblox?q=${encodeURIComponent(username)}`)
      const data = await apiRes.json()

      if (!data.status || !data.result) {
        return reply('❌ Perfil não encontrado ou indisponível. Verifique o username e tente novamente!')
      }

      const r = data.result
      const banido    = r.is_banned   ? '🔨 Sim' : '✅ Não'
      const verificado = r.is_verified ? '✅ Sim' : '❌ Não'
      const online    = r.presence?.isOnline ? '🟢 Online' : '🔴 Offline'

      const criado = r.created
        ? new Date(r.created).toLocaleDateString('pt-BR')
        : 'N/A'

      const linhas = [
        `╔━◈『 *ROBLOX STALK* 』◈`,
        `┃`,
        `┃ 𝄞 *Username    »* ${r.username}`,
        `┃ 𝄞 *Nome        »* ${r.display_name || 'N/A'}`,
        `┃ 𝄞 *ID          »* ${r.id}`,
        `┃ 𝄞 *Criado em   »* ${criado}`,
        `┃ 𝄞 *Status      »* ${online}`,
        `┃ 𝄞 *Localização »* ${r.presence?.location || 'N/A'}`,
        `┃ 𝄞 *Amigos      »* ${r.stats?.friends ?? '0'}`,
        `┃ 𝄞 *Seguidores  »* ${r.stats?.followers ?? '0'}`,
        `┃ 𝄞 *Seguindo    »* ${r.stats?.following ?? '0'}`,
        `┃ 𝄞 *Banido      »* ${banido}`,
        `┃ 𝄞 *Verificado  »* ${verificado}`,
      ]

      if (r.description) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Bio »* ${r.description}`)
      }

      if (r.profile_url) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Perfil »* ${r.profile_url}`)
      }

      linhas.push(`┗━◈`)

      const texto = linhas.join('\n')

      // Tenta enviar com o avatar do perfil
      if (r.avatar) {
        try {
          const imgRes    = await fetch(r.avatar)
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
