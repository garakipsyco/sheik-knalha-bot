module.exports = {
  name: 'stickerrandom',
  description: 'Envia uma ou mais figurinhas aleatórias',
  category: 'cmds-aleatorios',
  aliases: ['stickeraleatoria', 'figurinharandom', 'figaleatoria'],

  async execute({ columbina, from, info, args, reply, reagir }) {
    const valor = String(args[0] ?? '1').trim()

    if (!/^\d+$/.test(valor)) {
      return reply([
        `╔━◈『 *STICKER RANDOM* 』◈`,
        `┃`,
        `┃ 𝄞 Informe uma quantidade de 1 a 10.`,
        `┃ 𝄞 Ex: !stickerrandom`,
        `┃ 𝄞 Ex: !stickerrandom 5`,
        `┗━◈`,
      ].join('\n'))
    }

    const qtd = Number(valor)

    if (!Number.isInteger(qtd) || qtd < 1 || qtd > 10) {
      return reply('❌ A quantidade deve ser um número inteiro entre *1 e 10*.')
    }

    await reagir('🎲')

    try {
      const apiRes = await fetch('https://zone.api.br/api/v1/sticker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qtd }),
      })

      const data = await apiRes.json().catch(() => null)

      if (!apiRes.ok || !data?.status) {
        throw new Error(data?.error || `A API respondeu com HTTP ${apiRes.status}`)
      }

      const stickers = Array.isArray(data.stickers) ? data.stickers : []

      if (stickers.length === 0) {
        return reply('❌ A API não retornou nenhuma figurinha. Tente novamente!')
      }

      let enviadas = 0

      for (const sticker of stickers.slice(0, qtd)) {
        if (!sticker?.url) continue

        try {
          const arquivoRes = await fetch(sticker.url)

          if (!arquivoRes.ok) {
            throw new Error(`HTTP ${arquivoRes.status}`)
          }

          const buffer = Buffer.from(await arquivoRes.arrayBuffer())

          await columbina.sendMessage(
            from,
            { sticker: buffer },
            { quoted: info }
          )

          enviadas++
        } catch (err) {
          console.error(`[stickerrandom] Falha ao baixar figurinha: ${err.message}`)
        }
      }

      if (enviadas === 0) {
        return reply('❌ Não foi possível baixar as figurinhas retornadas pela API.')
      }

      await reagir('✅')

      if (enviadas < qtd) {
        await reply(`⚠️ Foram enviadas *${enviadas} de ${qtd}* figurinhas.`)
      }
    } catch (err) {
      console.error('[stickerrandom] Erro:', err)
      reply(`❌ Erro ao buscar figurinhas: ${err.message}`)
    }
  }
}
