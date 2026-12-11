const ZONE_API_KEY = 'garakigg'

module.exports = {
  name: 'consultaplaca',
  description: 'Consulta dados de um veículo pela placa',
  category: 'admin',
  aliases: ['placa', 'placainfo', 'veiculo'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const placa = args[0]?.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().trim()

    if (!placa || placa.length < 7) return reply([
      `╔━◈『 *CONSULTA PLACA* 』◈`,
      `┃`,
      `┃ 𝄞 Informe uma placa válida!`,
      `┃ 𝄞 Ex: !consultaplaca ABC1234`,
      `┃ 𝄞 Ex: !consultaplaca ABC1D23`,
      `┗━◈`,
    ].join('\n'))

    await reagir('🔍')

    try {
      const apiRes = await fetch(
        `https://zone.api.br/api/consultas/placa?plate=${placa}&apikey=${ZONE_API_KEY}`
      )
      const data = await apiRes.json()

      if (!data.status) {
        return reply(`❌ ${data.msg || 'Erro ao consultar placa. Verifique e tente novamente.'}`)
      }

      const r   = data.result || {}
      const car = r.caracteristicas || {}
      const cir = r.circulacao      || {}
      const pro = r.proprietario    || {}
      const oc  = r.ocorrencias     || []
      const fat = r.faturado        || {}

      const linhas = [
        `╔━◈『 *CONSULTA PLACA* 』◈`,
        `┃`,
        `┃ 𝄞 *Placa Nacional »* ${r.placanacional  || placa}`,
        `┃ 𝄞 *Placa Mercosul »* ${r.placamercosul  || 'N/A'}`,
        `┃ 𝄞 *UF             »* ${r.uf             || 'N/A'}`,
        `┃ 𝄞 *RENAVAM        »* ${r.renavam        || 'N/A'}`,
        `┃`,
        `┃ 𝄞 *Marca/Modelo   »* ${car.marcamodelo  || 'N/A'}`,
        `┃ 𝄞 *Ano Fab.       »* ${car.anofabricacao || 'N/A'}`,
        `┃ 𝄞 *Ano Modelo     »* ${car.anomodelo    || 'N/A'}`,
        `┃ 𝄞 *Cor            »* ${car.corveiculo   || 'N/A'}`,
        `┃ 𝄞 *Combustível    »* ${car.combustivel  || 'N/A'}`,
        `┃ 𝄞 *Potência       »* ${car.potencia     || 'N/A'} cv`,
        `┃ 𝄞 *Chassi         »* ${car.chassi       || 'N/A'}`,
      ]

      // Situação
      linhas.push(`┃`)
      linhas.push(`┃ 𝄞 *Chassi Sit.   »* ${cir.situacaochassi  || 'N/A'}`)
      linhas.push(`┃ 𝄞 *Circulação    »* ${cir.situacaoveiculo || 'N/A'}`)

      // Proprietário
      if (pro.nome) {
        linhas.push(`┃`)
        linhas.push(`┃ 𝄞 *Proprietário  »* ${pro.nome}`)
        if (pro.cpfcnpj) linhas.push(`┃ 𝄞 *CPF/CNPJ     »* ${pro.cpfcnpj}`)
        if (fat.municipio) linhas.push(`┃ 𝄞 *Município     »* ${fat.municipio}`)
      }

      // Ocorrências / boletins
      if (oc.length > 0) {
        linhas.push(`┃`)
        linhas.push(`┃ ⚠️ *OCORRÊNCIAS (${oc.length})*`)
        for (const o of oc.slice(0, 3)) {
          linhas.push(`┃ 𝄞 • ${o.descricaorubrica || 'N/A'}`)
          if (o.dataemissaobo) linhas.push(`┃    📅 ${o.dataemissaobo.split(' ')[0]}`)
          if (o.statusboletimocorrencia) linhas.push(`┃    📋 ${o.statusboletimocorrencia}`)
        }
        if (oc.length > 3) linhas.push(`┃ 𝄞 ...e mais ${oc.length - 3} ocorrência(s)`)
      } else {
        linhas.push(`┃`)
        linhas.push(`┃ ✅ *Sem ocorrências registradas*`)
      }

      linhas.push(`┗━◈`)

      await columbina.sendMessage(from, { text: linhas.join('\n') }, { quoted: info })

    } catch (err) {
      reply(`❌ Erro na consulta: ${err.message}`)
    }
  }
}
