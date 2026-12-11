const ZONE_API_KEY = 'garakigg'

module.exports = {
  name: 'consultacpf',
  description: 'Consulta dados completos de um CPF',
  category: 'admin',
  aliases: ['cpf', 'cpfinfo'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const cpf = args[0]?.replace(/\D/g, '').trim()

    if (!cpf || cpf.length !== 11) return reply([
      `╔━◈『 *CONSULTA CPF* 』◈`,
      `┃`,
      `┃ 𝄞 Informe um CPF válido!`,
      `┃ 𝄞 Ex: !consultacpf 12345678909`,
      `┗━◈`,
    ].join('\n'))

    await reagir('🔍')

    try {
      const apiRes = await fetch(
        `https://zone.api.br/api/consultas/cpf?cpf=${cpf}&apikey=${ZONE_API_KEY}`
      )
      const data = await apiRes.json()

      if (!data.status) {
        return reply(`❌ ${data.msg || 'Erro ao consultar CPF. Verifique o número e tente novamente.'}`)
      }

      const r = data.result || {}

      // ── Dados básicos (filiação) ──────────────────────────────────────────
      const fil    = (r.filiacao || [])[0] || {}
      const sit    = (r.situacaocadastral || [])[0] || {}
      const end    = (r.enderecos || [])[0] || {}
      const email  = (r.emails || [])[0] || {}
      const tel    = (r.telefoneshistorico || [])[0] || {}
      const obito  = (r.obito || [])[0] || null
      const ant    = (r.antecedentes || []).map(a => a.descricao).filter(Boolean)
      const veics  = r.veiculos || []
      const procs  = r.processos || []

      const cpfFmt = cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')

      const linhas = [
        `╔━◈『 *CONSULTA CPF* 』◈`,
        `┃`,
        `┃ 𝄞 *CPF         »* ${cpfFmt}`,
      ]

      if (fil.nome)          linhas.push(`┃ 𝄞 *Nome        »* ${fil.nome}`)
      if (fil.sexo)          linhas.push(`┃ 𝄞 *Sexo        »* ${fil.sexo === 'F' ? 'Feminino' : fil.sexo === 'M' ? 'Masculino' : fil.sexo}`)
      if (fil.naturalidade)  linhas.push(`┃ 𝄞 *Naturalidade »* ${fil.naturalidade}`)
      if (fil.nacionalidade) linhas.push(`┃ 𝄞 *Nacionalidade »* ${fil.nacionalidade}`)
      if (fil.rendaatual)    linhas.push(`┃ 𝄞 *Renda        »* R$ ${fil.rendaatual}`)

      // Situação cadastral
      if (sit.descricaosit) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Situação     »* ${sit.descricaosit}`)
        if (sit.datasit) linhas.push(`┃ 𝄞 *Data Sit.    »* ${sit.datasit}`)
      }

      // Filiação
      if (fil.nomemae || fil.nomepai) {
        linhas.push(`┃`)
        if (fil.nomemae) linhas.push(`┃ 𝄞 *Mãe         »* ${fil.nomemae}`)
        if (fil.nomepai) linhas.push(`┃ 𝄞 *Pai         »* ${fil.nomepai}`)
      }

      // Endereço
      if (end.logradouro) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Endereço    »* ${end.logradouro}, ${end.numero || 'S/N'}`)
        if (end.bairro)    linhas.push(`┃ 𝄞 *Bairro      »* ${end.bairro}`)
        if (end.cidade)    linhas.push(`┃ 𝄞 *Cidade      »* ${end.cidade} - ${end.siglauf || ''}`)
        if (end.cep)       linhas.push(`┃ 𝄞 *CEP         »* ${end.cep}`)
      }

      // Contato
      const temContato = email.email || tel.telefone
      if (temContato) {
        linhas.push(`┃`)
        if (email.email) linhas.push(`┃ 𝄞 *E-mail      »* ${email.email}`)
        if (tel.telefone) linhas.push(`┃ 𝄞 *Telefone    »* (${tel.ddd}) ${tel.telefone} [${tel.tipo || 'N/A'}]`)
      }

      // Óbito
      if (obito) {
        linhas.push(`┃`)
        linhas.push(`┃ ⚠️ *ÓBITO REGISTRADO*`)
        linhas.push(`┃ 𝄞 *Data        »* ${obito.dataobito || 'N/A'}`)
        if (obito.cartorio) linhas.push(`┃ 𝄞 *Cartório    »* ${obito.cartorio}`)
      }

      // Antecedentes
      if (ant.length > 0) {
        linhas.push(`┃`)
        linhas.push(`┃ ⚠️ *ANTECEDENTES*`)
        for (const a of ant) linhas.push(`┃ 𝄞 • ${a}`)
      }

      // Extras resumidos
      linhas.push(`┃`)
      linhas.push(`┃ 𝄞 *Veículos    »* ${veics.length > 0 ? veics.length : 'Nenhum'}`)
      linhas.push(`┃ 𝄞 *Processos   »* ${procs.length > 0 ? procs.length : 'Nenhum'}`)

      linhas.push(`┗━◈`)

      await columbina.sendMessage(from, { text: linhas.join('\n') }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro na consulta: ${err.message}`)
    }
  }
}
