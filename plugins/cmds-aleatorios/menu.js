const fs = require('fs')

const categorias = {
  'admin':           { icon: '🛡️', titulo: 'ADMIN',          imagem: './arquivos/imagem/menua-admin.png' },
  'dono':            { icon: '👑', titulo: 'DONO',           imagem: './arquivos/imagem/menu-dono.png' },
  'cmds-aleatorios': { icon: '🎲', titulo: 'GERAIS',         imagem: './arquivos/imagem/comandos-aleatorios.png' },
  'resenha':         { icon: '🎮', titulo: 'JOGOS',          imagem: './arquivos/imagem/menu-resenha.png' },
  'downloads':       { icon: '⬇️', titulo: 'DOWNLOADS',      imagem: './arquivos/imagem/menu-downloads.png' },
  'efeitos':         { icon: '🎨', titulo: 'EFEITOS',        imagem: './arquivos/imagem/menu-efeitos.png' },
  'midias':          { icon: '🖼️', titulo: 'MÍDIAS',         imagem: './arquivos/imagem/menu-midias.png' },
  'inteligencia-ia': { icon: '🤖', titulo: 'INTELIGÊNCIA IA',imagem: './arquivos/imagem/menu-inteligencia-ia.png' },
  'premium':         { icon: '💎', titulo: 'PREMIUM',        imagem: './arquivos/imagem/menu-premium.png' },
}

function montarTextoCategoria({ prefix, cmds, icon, titulo }) {
  const linhas = cmds.map(c =>
    `│ ${prefix}${c.name}${c.description ? ` — ${c.description}` : ''}`
  ).join('\n')

  return `╭${icon}━━━ ${titulo} ━━━${icon}╮\n${linhas}\n╰${icon}━━━━━━━━━━━━━━${icon}╯`
}

function montarPayloadDoMenu({ texto, videoPath }) {
  if (videoPath) {
    return {
      video: fs.readFileSync(videoPath),
      caption: texto,
      mimetype: 'video/mp4',
      gifPlayback: true
    }
  }

  return {
    text: texto
  }
}

module.exports = {
  name: 'menu',
  description: 'Exibe o menu de comandos',
  category: 'cmds-aleatorios',
  aliases: ['ajuda', 'help', 'cmds'],
  async execute({ columbina, from, info, args, reply, prefix, commandManager, config, buttonId }) {
    const catArg = (args[0] || '').toLowerCase()
    const categoriaSelecionada = (buttonId || '').replace(/^menu:/, '').toLowerCase()
    const chaveCategoria = catArg || categoriaSelecionada

    if (chaveCategoria && categorias[chaveCategoria]) {
      const cmds = commandManager.ObterComandosPorCategoria(chaveCategoria)
      const { icon, titulo, imagem } = categorias[chaveCategoria]

      if (!cmds.length) return reply(`${icon} Nenhum comando em ${titulo}`)

      const texto = montarTextoCategoria({ prefix, cmds, icon, titulo })

      try {
        if (imagem && fs.existsSync(imagem)) {
          await columbina.sendMessage(from, {
            image: fs.readFileSync(imagem),
            caption: texto
          }, { quoted: info })
        } else {
          await reply(texto)
        }
      } catch {
        await reply(texto)
      }
      return
    }

    const totalCmds = commandManager.ObterTodosComandos().filter(c => !c.isAlias).length
    const texto = [
      `🤖 *${config.NomeDoBot || 'Sheik Knalha'}*`,
      ``,
      `📌 Prefixo: ${prefix}`,
      `📦 Total de comandos: ${totalCmds}`,
      ``,
      `Selecione uma categoria abaixo:`
    ].join('\n')

    try {
      const mp4Path = './arquivos/video/menu.mp4'
      const videoPath = fs.existsSync(mp4Path) ? mp4Path : null
      const payload = montarPayloadDoMenu({ texto, videoPath })

      await columbina.sendMessage(from, payload, { quoted: info })
    } catch (err) {
      await reply(`Erro ao montar o menu: ${err.message}`)
    }
  }
}
