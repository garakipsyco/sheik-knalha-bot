'use strict'

// !setcmdpremium <cmd>  — marca um comando como exclusivo para premium
// !rmcmdpremium  <cmd>  — remove a restrição premium de um comando
// !listcmdpremium       — lista todos os comandos marcados como premium

module.exports = {
  name: 'setcmdpremium',
  aliases: ['addcmdpremium'],
  description: 'Marca um comando como exclusivo para usuários premium',
  category: 'dono',

  async execute (ctx) {
    const { sock, from, info, args, prefix, commandManager, isDono } = ctx
    // Dono principal ou secundário
    if (typeof isDono !== 'function' || !isDono()) {
      return sock.sendMessage(from, { text: 'Apenas o dono pode usar esse comando.' }, { quoted: info })
    }

    const alvo = (args[0] || '').replace(/^[!./]/, '').toLowerCase().trim()
    if (!alvo) {
      return sock.sendMessage(from, {
        text: `Informe o comando.\nExemplo: ${prefix}setcmdpremium stalktiktok`
      }, { quoted: info })
    }

    const adicionado = commandManager.addComandoPremium(alvo)
    return sock.sendMessage(from, {
      text: adicionado
        ? `Comando !${alvo} marcado como premium. Só usuários premium poderão usá-lo.`
        : `O comando !${alvo} já estava na lista premium.`
    }, { quoted: info })
  }
}
