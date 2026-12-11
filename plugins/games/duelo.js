'use strict'
const g = require('../../database/games.js')

module.exports = {
  name: 'duelo',
  category: 'games',
  description: 'Duelo amistoso de pontuação, sem apostas ou transferência de moedas',
  aliases: ['duel'],
  async execute({ columbina, from, info, args = [], reply, isGroup, sender, senderAlt, senderResolvido, pushname, groupMembers = [] }) {
    if (!isGroup) return reply('❌ Este comando só funciona em grupos.')

    const key = g.normalizeIdentity(senderResolvido, senderAlt, sender)
    const action = String(args[0] || '').toLowerCase()
    const session = g.getSession(from, 'duelo')

    if (action === 'aceitar' && session) {
      if (key !== session.state.p2) return reply('❌ Somente a pessoa desafiada pode aceitar.')
      const state = session.state
      const score1 = g.randomInt(1, 100)
      const score2 = g.randomInt(1, 100)
      g.deleteSession(from, 'duelo')

      if (score1 === score2) {
        return reply(`🤝 Empate! ${state.p1name}: ${score1} pontos | ${state.p2name}: ${score2} pontos.`)
      }

      const firstWon = score1 > score2
      const winner = firstWon ? state.p1 : state.p2
      const winnerJid = firstWon ? state.p1jid : state.p2jid
      const winnerName = firstWon ? state.p1name : state.p2name
      const loser = firstWon ? state.p2 : state.p1
      const loserName = firstWon ? state.p2name : state.p1name
      g.touchStat(from, winner, winnerName, { plays: 1, wins: 1, points: 20 })
      g.touchStat(from, loser, loserName, { plays: 1, losses: 1, points: 5 })

      return columbina.sendMessage(from, {
        text: `⚔️ *DUELO AMISTOSO*\\n\\n🎯 ${state.p1name}: ${score1} pontos\\n🎯 ${state.p2name}: ${score2} pontos\\n\\n🏆 @${winnerJid.split('@')[0]} venceu!`,
        mentions: [state.p1jid, state.p2jid]
      }, { quoted: info })
    }

    if (session) return reply('⚔️ Já existe um duelo aguardando resposta neste grupo. Use !duelo aceitar.')

    const target = g.mentionFromInfo(info)
    if (!target) return reply('❗ Marque uma pessoa para desafiar. Exemplo: !duelo @membro')

    const member = g.findMember(groupMembers, target)
    const targetKey = g.normalizeIdentity(member?.phoneNumber, member?.pn, member?.jid, member?.id, member?.lid, target)
    if (!targetKey || targetKey === key) return reply('❌ Escolha outra pessoa do grupo.')

    const targetName = g.displayMember(member, target)
    g.setSession(from, 'duelo', {
      p1: key,
      p1jid: sender,
      p1name: pushname || 'Desafiante',
      p2: targetKey,
      p2jid: target,
      p2name: targetName
    })

    return columbina.sendMessage(from, {
      text: `⚔️ @${target.split('@')[0]}, ${pushname || 'Alguém'} te desafia para um duelo amistoso de pontuação.\\nUse *!duelo aceitar* para participar. Não há apostas nem transferência de moedas.`,
      mentions: [target]
    }, { quoted: info })
  }
}
