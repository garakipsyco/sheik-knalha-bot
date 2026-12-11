'use strict'

module.exports = {
  name: 'brat',
  description: 'Gera uma figurinha estilo BRAT com o texto que você quiser',
  category: 'cmds-aleatorios',
  aliases: ['bratgen', 'bratfig'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const entrada = args.join(' ').trim()
    if (!entrada) {
      return reply(
        '📝 Envie um texto!\n' +
        'Ex: *!brat seu texto aqui*\n' +
        'Ex animado: *!brat anim seu texto aqui*\n' +
        'Ex sem animação: *!brat seu texto aqui*'
      )
    }

    // !brat anim texto...    -> animado
    // !brat texto...         -> sem animação
    // Também aceita: animado, gif, static, estatico, estático.
    const partes = [...args]
    const modo = (partes[0] || '').toLowerCase()

    const modosAnimados = ['anim', 'animado', 'gif']
    const modosEstaticos = ['static', 'estatico', 'estático', 'normal']

    let animado = false

    if (modosAnimados.includes(modo)) {
      animado = true
      partes.shift()
    } else if (modosEstaticos.includes(modo)) {
      animado = false
      partes.shift()
    }

    const texto = partes.join(' ').trim()

    if (!texto) {
      return reply('📝 Faltou o texto do BRAT.')
    }

    await reagir('🟩')

    let data
    try {
      const params = new URLSearchParams({ text: texto, animado: String(animado) })
      const res = await fetch(`https://zone.api.br/api/brat?${params}`)
      data = await res.json()
    } catch (e) {
      return reply('❌ Erro ao conectar com a API. Tente novamente.')
    }

    if (!data?.status || !data?.imagem) {
      return reply(`❌ A API retornou um erro: ${data?.msg || data?.error || 'resposta inválida'}`)
    }

    try {
      const imgRes = await fetch(data.imagem)
      const buffer = Buffer.from(await imgRes.arrayBuffer())

      await columbina.sendMessage(from, {
        sticker: buffer
      }, { quoted: info })
    } catch (e) {
      return reply('❌ Erro ao baixar a imagem da API.')
    }
  }
}
