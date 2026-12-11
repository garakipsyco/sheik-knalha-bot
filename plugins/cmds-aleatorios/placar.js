module.exports = {
  name: 'placar',
  description: 'Consulta placar e cronologia de jogos de futebol',
  category: 'cmds-aleatorios',
  aliases: ['futebol', 'jogo', 'score'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const busca = args.join(' ').trim()

    if (!busca) return reply([
      `╔━◈『 *PLACAR DE FUTEBOL* 』◈`,
      `┃`,
      `┃ 𝄞 Informe o jogo para buscar!`,
      `┃ 𝄞 Ex: !placar brasil x japao`,
      `┃ 𝄞 Ex: !placar flamengo x palmeiras`,
      `┗━◈`,
    ].join('\n'))

    await reagir('⚽')

    try {
      const query   = busca.replace(/\s+x\s+/gi, ' ').replace(/\s+/g, '+')
      const apiRes  = await fetch(`https://zone.api.br/api/placar?search=${encodeURIComponent(busca)}`)
      const data    = await apiRes.json()

      if (!data.status || !data.result) {
        return reply(`❌ Jogo não encontrado para *"${busca}"*. Tente com nomes diferentes!`)
      }

      const r      = data.result
      const casa   = r.times?.casa  || 'Casa'
      const fora   = r.times?.fora  || 'Fora'
      const gCasa  = r.placar?.casa || '0'
      const gFora  = r.placar?.fora || '0'
      const status = r.status       || 'N/A'

      // Ícone de status
      const statusIcon = status.toLowerCase().includes('andamento') ? '🟢'
        : status.toLowerCase().includes('encerrado') || status.toLowerCase().includes('fim') ? '🔴'
        : '🟡'

      // Limpa caracteres HTML (&#39; → ')
      const limpar = str => (str || '').replace(/&#?\w+;/g, "'").replace(/\u0027/g, "'")

      // Ícone por tipo de evento
      const iconeEvento = tipo => {
        if (!tipo) return '•'
        const t = tipo.toLowerCase()
        if (t.includes('gol'))               return '⚽'
        if (t.includes('assistência'))       return '🅰️'
        if (t.includes('cartão amarelo'))    return '🟨'
        if (t.includes('cartão vermelho'))   return '🟥'
        if (t.includes('entra'))             return '🔄'
        if (t.includes('sai'))               return '↩️'
        if (t.includes('pênalti'))           return '🎯'
        return '•'
      }

      const linhas = [
        `╔━◈『 *PLACAR DE FUTEBOL* 』◈`,
        `┃`,
        `┃ 𝄞 ${statusIcon} *${status}*`,
        `┃`,
        `┃ 🏠 *${casa}*`,
        `┃ ⚽ *${gCasa} × ${gFora}*`,
        `┃ ✈️ *${fora}*`,
      ]

      // Cronologia — filtra e exibe eventos relevantes
      const crono = r.cronologia || []
      if (crono.length > 0) {
        // Separa gols e cartões (eventos principais) das substituições
        const principais = crono.filter(e => {
          const t = (e.tipo || '').toLowerCase()
          return t.includes('gol') || t.includes('cartão') || t.includes('pênalti') || t.includes('assistência')
        })
        const subs = crono.filter(e => (e.tipo || '').toLowerCase().includes('entra'))

        if (principais.length > 0) {
          linhas.push(`┃`)
          linhas.push(`┃ 𝄞 *━━ EVENTOS ━━*`)
          for (const e of principais) {
            const min    = limpar(e.minuto) || '?'
            const jogador = e.jogador || 'N/A'
            const detalhe = e.detalhe ? ` (${e.detalhe})` : ''
            linhas.push(`┃ ${iconeEvento(e.tipo)} *${min}* — ${jogador}${detalhe}`)
            linhas.push(`┃    📌 ${e.time || ''} • ${e.periodo || ''}`)
          }
        }

        if (subs.length > 0) {
          linhas.push(`┃`)
          linhas.push(`┃ 𝄞 *━━ SUBSTITUIÇÕES (${subs.length}) ━━*`)
          for (const e of subs.slice(0, 6)) {
            const min    = limpar(e.minuto) || '?'
            const saiu   = crono.find(x =>
              x.periodo === e.periodo &&
              x.minuto  === e.minuto  &&
              x.time    === e.time    &&
              (x.tipo || '').toLowerCase().includes('sai')
            )
            const entrou = e.jogador || 'N/A'
            const saindoNome = saiu?.jogador || '?'
            linhas.push(`┃ 🔄 *${min}* ${e.time || ''}`)
            linhas.push(`┃    ↩️ ${saindoNome} → ${entrou}`)
          }
          if (subs.length > 6) linhas.push(`┃ 𝄞 ...e mais ${subs.length - 6} substituição(ões)`)
        }
      }

      linhas.push(`┗━◈`)

      await columbina.sendMessage(from, { text: linhas.join('\n') }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro ao buscar placar: ${err.message}`)
    }
  }
}
