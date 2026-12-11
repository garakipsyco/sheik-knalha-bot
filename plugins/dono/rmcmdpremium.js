'use strict'

module.exports = {
  name: 'rmcmdpremium',
  aliases: ['removecmdpremium'],
  description: 'Remove a restrição premium de um comando',
  category: 'dono',

  async execute (ctx) {
    const { sock, from, info, args, prefix, commandManager, isDono } = ctx
    if (typeof isDono !== 'function' || !isDono()) {
      return sock.sendMessage(from, { text: 'Apenas o dono pode usar esse comando.' }, { quoted: info })
    }

    const alvo = (args[0] || '').replace(/^[!./]/, '').toLowerCase().trim()
    if (!alvo) {
      return sock.sendMessage(from, {
        text: `Informe o comando.\nExemplo: ${prefix}rmcmdpremium stalktiktok`
      }, { quoted: info })
    }

    const removido = commandManager.removeComandoPremium(alvo)
    return sock.sendMessage(from, {
      text: removido
        ? `Restrição premium removida do comando !${alvo}. Agora qualquer usuário pode usá-lo.`
        : `O comando !${alvo} não estava na lista premium.`
    }, { quoted: info })
  }
}
