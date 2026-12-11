const { randomItem } = require('../../arquivos/js/exports.js')

const frases = [
  '💞 Eles são feitos um para o outro!',
  '💕 O amor de vocês é infinito!',
  '❤️ Juntos são imparáveis!',
  '🌹 Que casal lindo!',
  '💑 O destino uniu vocês!',
  '🎊 Que amor bonito!',
]

module.exports = {
  name: 'casal',
  description: 'Sorteia o casal do grupo',
  category: 'cmds-aleatorios',
  aliases: ['ship', 'par'],
  async execute({ columbina, from, info, reply, isGroup, sender, groupMembers }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    const membros = (groupMembers || []).map(m => m.phoneNumber || m.id || m.jid || m.lid).filter(Boolean)
    if (membros.length < 2) return reply('❌ Grupo precisa ter pelo menos 2 membros!')

    const p1 = sender
    const outros = membros.filter(m => m.split('@')[0] !== p1.split('@')[0])
    const p2 = randomItem(outros)
    if (!p2) return reply('❌ Não há outro membro para parear!')

    const num1 = p1.split('@')[0]
    const num2 = p2.split('@')[0]
    const frase = randomItem(frases)
    const compat = Math.floor(Math.random() * 41) + 60

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *CASAL DO DIA* 』◈`,
        `┃`,
        `┃ 💘 @${num1}`,
        `┃ 𝄞 +`,
        `┃ 💘 @${num2}`,
        `┃`,
        `┃ 𝄞 *Compatibilidade »* ${compat}%`,
        `┃`,
        `┃ ${frase}`,
        `┗━◈`,
      ].join('\n'),
      mentions: [p1, p2]
    }, { quoted: info })
  }
}
