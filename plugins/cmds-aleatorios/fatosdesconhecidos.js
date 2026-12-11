module.exports = {
  name: 'fatosdesconhecidos',
  description: 'Retorna uma curiosidade aleatória da Fatos Desconhecidos',
  category: 'cmds-aleatorios',
  aliases: ['fato', 'curiosidade', 'fatodesconhecido'],
  async execute({ columbina, from, info, reply, reagir }) {
    await reagir('🔎')

    try {
      const apiRes = await fetch('https://zone.api.br/api/fatosdesconhecidos')
      const data = await apiRes.json()

      if (!data.status || !data.resultado) {
        return reply('❌ Não foi possível obter uma curiosidade agora. Tente novamente!')
      }

      const r = data.resultado

      // Limpa o conteúdo: remove linhas com "Foto:" e quebras excessivas
      const conteudoLimpo = (r.conteudo || '')
        .split('\n')
        .map(l => l.trim())
        .filter(l => l && !l.startsWith('Foto:'))
        .join('\n')

      // Limita o conteúdo para não ultrapassar o limite do WhatsApp
      const MAX_CHARS = 900
      const conteudoCortado = conteudoLimpo.length > MAX_CHARS
        ? conteudoLimpo.slice(0, MAX_CHARS).trimEnd() + '...'
        : conteudoLimpo

      const linhas = [
        `╔━◈『 *FATOS DESCONHECIDOS* 』◈`,
        `┃`,
        `┃ 𝄞 *${r.titulo || 'Curiosidade'}*`,
        `┃`,
      ]

      if (r.descricao && r.descricao.trim()) {
        linhas.push(`┃ 📌 _${r.descricao.trim()}_`)
        linhas.push(`┃`)
      }

      // Adiciona o conteúdo linha a linha com prefixo da borda
      for (const linha of conteudoCortado.split('\n')) {
        linhas.push(`┃ ${linha}`)
      }

      linhas.push(`┗━◈`)

      const texto = linhas.join('\n')

      await columbina.sendMessage(from, { text: texto }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro ao buscar curiosidade: ${err.message}`)
    }
  }
}
