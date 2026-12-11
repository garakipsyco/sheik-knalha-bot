'use strict'

module.exports = {
  name: 'listcmdpremium',
  aliases: ['cmdspremium'],
  description: 'Lista todos os comandos marcados como exclusivos para premium',
  category: 'dono',

  async execute (ctx) {
    const { sock, from, info, commandManager, isDono } = ctx
    if (typeof isDono !== 'function' || !isDono()) {
      return sock.sendMessage(from, { text: 'Apenas o dono pode usar esse comando.' }, { quoted: info })
    }

    const lista = commandManager.listComandosPremium()
    if (!lista.length) {
      return sock.sendMessage(from, {
        text: 'Nenhum comando está marcado como premium no momento.'
      }, { quoted: info })
    }

    const texto = 'Comandos exclusivos para premium:\n\n' + lista.map(c => `!${c}`).join('\n')
    return sock.sendMessage(from, { text: texto }, { quoted: info })
  }
}
