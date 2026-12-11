const { randomItem } = require('../../arquivos/js/exports.js')

module.exports = {
  name: 'sorteio',
  description: 'Sorteia um membro aleatório do grupo',
  category: 'cmds-aleatorios',
  aliases: ['sortear', 'random', 'aleatorio'],
  async execute({ columbina, from, info, q, reply, isGroup, groupMembers }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')

    // Sorteio de itens de uma lista
    if (q && q.includes(',')) {
      const itens = q.split(',').map(i => i.trim()).filter(Boolean)
      if (itens.length < 2) return reply('❗ Coloque pelo menos 2 itens separados por vírgula!')
      const sorteado = randomItem(itens)
      return reply([
        `╔━◈『 *SORTEIO* 』◈`,
        `┃`,
        `┃ 𝄞 *Itens   »* ${itens.join(', ')}`,
        `┃`,
        `┃ 🏆 *Resultado »* ${sorteado}`,
        `┗━◈`,
      ].join('\n'))
    }

    const membros = (groupMembers || []).map(m => m.phoneNumber || m.id || m.jid || m.lid).filter(Boolean)
    if (!membros.length) return reply('❌ Grupo sem membros!')

    const sorteado = randomItem(membros)
    const num = sorteado.split('@')[0]

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *SORTEIO* 』◈`,
        `┃`,
        `┃ 🎲 O sortudo(a) do dia é:`,
        `┃`,
        `┃ 🏆 *@${num}* 🏆`,
        `┃`,
        `┃ 𝄞 Parabéns! 🎉`,
        `┗━◈`,
      ].join('\n'),
      mentions: [sorteado]
    }, { quoted: info })
  }
}
