const fs = require('fs')

class MenuSystem {
  constructor(commandManager) {
    this.commandManager = commandManager
    this.hiddenCommandsFile = './arquivos/json/commandos_ocultos.json'
    this.carregarComandosOcultos()
  }

  carregarComandosOcultos() {
    try {
      if (fs.existsSync(this.hiddenCommandsFile)) {
        this.hiddenCommands = JSON.parse(fs.readFileSync(this.hiddenCommandsFile))
      } else {
        this.hiddenCommands = {}
        fs.writeFileSync(this.hiddenCommandsFile, JSON.stringify({}, null, 2))
      }
    } catch { this.hiddenCommands = {} }
  }

  salvarComandosOcultos() {
    fs.writeFileSync(this.hiddenCommandsFile, JSON.stringify(this.hiddenCommands, null, 2))
  }

  ocultarComando(categoria, nomeComando) {
    if (!this.hiddenCommands[categoria]) this.hiddenCommands[categoria] = []
    if (!this.hiddenCommands[categoria].includes(nomeComando)) {
      this.hiddenCommands[categoria].push(nomeComando)
      this.salvarComandosOcultos()
      return true
    }
    return false
  }

  restaurarComando(categoria, nomeComando) {
    if (this.hiddenCommands[categoria]) {
      const index = this.hiddenCommands[categoria].indexOf(nomeComando)
      if (index !== -1) {
        this.hiddenCommands[categoria].splice(index, 1)
        this.salvarComandosOcultos()
        return true
      }
    }
    return false
  }

  isComandoOculto(categoria, nomeComando) {
    return Array.isArray(this.hiddenCommands[categoria]) && this.hiddenCommands[categoria].includes(nomeComando)
  }

  getCommandsByFolder(folderName) {
    const todos = this.commandManager.ObterComandosPorCategoria(folderName)
    return todos.filter(cmd => {
      const nome = cmd.name || cmd.originalName
      return !this.isComandoOculto(folderName, nome)
    })
  }

  gerarMenuCategoria(commands, prefix, titulo, icone = '⭐') {
    if (!commands || commands.length === 0) {
      return `╭${icone}━━━━━━━━━━━━━${icone}╮\n  ${titulo}\n  Nenhum comando\n╰${icone}━━━━━━━━━━━━━${icone}╯`
    }
    const linhas = commands.map(cmd => `│ ${prefix}${cmd.name}`).join('\n')
    return `╭${icone}━━━━━━━━━━━━━${icone}╮\n│ 『 ${titulo} 』\n${linhas}\n╰${icone}━━━━━━━━━━━━━${icone}╯`
  }
}

module.exports = MenuSystem
