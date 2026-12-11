const ZONE_API_KEY = 'garakigg'

module.exports = {
  name: 'consultacnh',
  description: 'Consulta dados de CNH via CPF',
  category: 'admin',
  aliases: ['cnh', 'cnhinfo', 'habilitacao'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const cpf = args[0]?.replace(/\D/g, '').trim()

    if (!cpf || cpf.length !== 11) return reply([
      `╔━◈『 *CONSULTA CNH* 』◈`,
      `┃`,
      `┃ 𝄞 Informe um CPF válido!`,
      `┃ 𝄞 Ex: !consultacnh 12345678909`,
      `┗━◈`,
    ].join('\n'))

    await reagir('🔍')

    try {
      const apiRes = await fetch(
        `https://zone.api.br/api/consultas/cnh?cpf=${cpf}&apikey=${ZONE_API_KEY}`
      )
      const data = await apiRes.json()

      if (!data.status) {
        return reply(`❌ ${data.msg || 'CPF não encontrado ou sem CNH vinculada.'}`)
      }

      const r = data.result || {}

      const cpfFmt = cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')

      const nascFmt = r.nasc
        ? new Date(r.nasc).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
        : 'N/A'

      const sexoFmt = r.sexo === 'F' ? 'Feminino'
        : r.sexo === 'M' ? 'Masculino'
        : r.sexo || 'N/A'

      const linhas = [
        `╔━◈『 *CONSULTA CNH* 』◈`,
        `┃`,
        `┃ 𝄞 *CPF          »* ${cpfFmt}`,
        `┃ 𝄞 *Nome         »* ${r.nome         || 'N/A'}`,
        `┃ 𝄞 *Nascimento   »* ${nascFmt}`,
        `┃ 𝄞 *Sexo         »* ${sexoFmt}`,
        `┗━◈`,
      ]

      await columbina.sendMessage(from, { text: linhas.join('\n') }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro na consulta: ${err.message}`)
    }
  }
}
