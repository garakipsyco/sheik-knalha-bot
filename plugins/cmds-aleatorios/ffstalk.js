const ZONE_API_KEY = 'garakigg'

module.exports = {
  name: 'ffstalk',
  description: 'Consulta perfil completo do Free Fire (bio, guilda, stats e gráfico)',
  category: 'cmds-aleatorios',
  aliases: ['freefire', 'ffinfo', 'ffperfil'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const id = args[0]?.replace(/\D/g, '').trim()

    if (!id) return reply([
      `╔━◈『 *FREE FIRE STALK* 』◈`,
      `┃`,
      `┃ 𝄞 Informe o ID do jogador!`,
      `┃ 𝄞 Ex: !ffstalk 123456789`,
      `┗━◈`,
    ].join('\n'))

    await reagir('🔍')

    try {
      const apiRes = await fetch(
        `https://zone.api.br/api/ffstalkv2?id=${id}&apikey=${ZONE_API_KEY}`
      )
      const data = await apiRes.json()

      if (!data.status) {
        return reply(`❌ ${data.msg || 'ID não encontrado. Verifique e tente novamente.'}`)
      }

      const s = data.stats_gerais || {}
      const p = s.partidas  || {}
      const v = s.vitorias  || {}
      const a = s.abates    || {}
      const k = s.kd        || {}
      const h = s.taxa_hs   || {}

      const linhas = [
        `╔━◈『 *FREE FIRE STALK* 』◈`,
        `┃`,
        `┃ 𝄞 *ID          »* ${data.uid           || id}`,
        `┃ 𝄞 *Nickname    »* ${data.nickname       || 'N/A'}`,
        `┃ 𝄞 *Nível       »* ${data.level          || 'N/A'}`,
        `┃ 𝄞 *XP          »* ${data.xp             || '0'}`,
        `┃ 𝄞 *Região      »* ${data.region         || 'N/A'}`,
        `┃ 𝄞 *Likes       »* ${data.likes          || '0'}`,
      ]

      if (data.bio) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Bio         »* ${data.bio}`)
      }

      if (data.guilda) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Guilda      »* ${data.guilda}`)
      }

      if (data.passe_booyah !== null && data.passe_booyah !== undefined) {
        linhas.push(`┃ 𝄞 *Passe Booyah »* ${data.passe_booyah}`)
      }

      if (data.account_created) linhas.push(`┃ 𝄞 *Conta criada »* ${data.account_created}`)
      if (data.last_login)      linhas.push(`┃ 𝄞 *Último login »* ${data.last_login}`)

      // Stats
      const temStats = (p.solo || 0) + (p.duo || 0) + (p.squad || 0) > 0
      if (temStats) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *━━ ESTATÍSTICAS ━━*`)
        linhas.push(`┃ 𝄞 *Modo     »* Solo  | Duo   | Squad`)
        linhas.push(`┃ 𝄞 *Partidas »* ${String(p.solo||0).padEnd(5)} | ${String(p.duo||0).padEnd(5)} | ${p.squad||0}`)
        linhas.push(`┃ 𝄞 *Vitórias »* ${String(v.solo||0).padEnd(5)} | ${String(v.duo||0).padEnd(5)} | ${v.squad||0}`)
        linhas.push(`┃ 𝄞 *Abates   »* ${String(a.solo||0).padEnd(5)} | ${String(a.duo||0).padEnd(5)} | ${a.squad||0}`)
        linhas.push(`┃ 𝄞 *K/D      »* ${String(k.solo||0).padEnd(5)} | ${String(k.duo||0).padEnd(5)} | ${k.squad||0}`)
        linhas.push(`┃ 𝄞 *HS%      »* ${String(h.solo||0).padEnd(5)} | ${String(h.duo||0).padEnd(5)} | ${h.squad||0}`)
      }

      linhas.push(`┗━◈`)

      const texto = linhas.join('\n')

      // Tenta enviar gráfico radar como imagem principal
      const chartUrl  = data.chart_url
      const avatarUrl = data.imagens?.avatar

      const imagemUrl = chartUrl || avatarUrl

      if (imagemUrl) {
        try {
          const imgRes    = await fetch(imagemUrl)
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
