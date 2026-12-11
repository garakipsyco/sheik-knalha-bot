const { normalizeJid, randomItem } = require('../../arquivos/js/exports.js')

const quizPerguntas = [
  { p: 'Qual a capital do Brasil?', r: 'brasília' },
  { p: 'Quanto é 7 × 8?', r: '56' },
  { p: 'Maior planeta do sistema solar?', r: 'júpiter' },
  { p: 'Elemento químico do ouro?', r: 'au' },
  { p: 'Onde nasceu o futebol?', r: 'inglaterra' },
  { p: 'Lados de um hexágono?', r: '6' },
  { p: 'Quem escreveu Dom Casmurro?', r: 'machado de assis' },
  { p: 'Oceano mais extenso?', r: 'pacífico' },
  { p: 'Estados do Brasil?', r: '26' },
  { p: 'Metal mais leve?', r: 'lítio' },
  { p: 'Quanto é a raiz de 144?', r: '12' },
  { p: 'Qual o país mais populoso?', r: 'china' },
  { p: 'Autor de "O Alquimista"?', r: 'paulo coelho' },
]

const duelos = new Map()

module.exports = {
  name: 'dueloquiz',
  description: 'Duelo de quiz entre dois jogadores',
  category: 'resenha',
  aliases: ['duel', 'quizduelo'],
  async execute({ columbina, from, info, args, q, reply, reagir, isGroup, sender }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')

    const senderNorm = normalizeJid(sender)
    const duelo = duelos.get(from)

    // Responder pergunta ativa
    if (duelo?.status === 'active' && duelo.current === senderNorm) {
      const resposta = q.trim().toLowerCase()
      const correta = duelo.pergunta.r.toLowerCase()
      if (resposta.includes(correta)) {
        const pontos = (duelo.placar[senderNorm] || 0) + 1
        duelo.placar[senderNorm] = pontos

        if (pontos >= 3) {
          const perdedor = senderNorm === duelo.p1 ? duelo.p2 : duelo.p1
          duelos.delete(from)
          await reagir('🏆')
          return columbina.sendMessage(from, {
            text: [
              `╔━◈『 *DUELO ENCERRADO!* 』◈`,
              `┃`,
              `┃ 🏆 *Vencedor »* @${senderNorm.split('@')[0]} (${pontos} pts)`,
              `┃ 💔 *Perdedor »* @${perdedor.split('@')[0]}`,
              `┗━◈`,
            ].join('\n'),
            mentions: [senderNorm, perdedor]
          }, { quoted: info })
        }

        duelo.current = senderNorm === duelo.p1 ? duelo.p2 : duelo.p1
        const next = randomItem(quizPerguntas)
        duelo.pergunta = next
        duelos.set(from, duelo)

        return columbina.sendMessage(from, {
          text: [
            `╔━◈『 *DUELO QUIZ* 』◈`,
            `┃`,
            `┃ ✅ *@${senderNorm.split('@')[0]}* acertou! +1 ponto`,
            `┃ 𝄞 *Placar »* @${duelo.p1.split('@')[0]} ${duelo.placar[duelo.p1] || 0} × ${duelo.placar[duelo.p2] || 0} @${duelo.p2.split('@')[0]}`,
            `┃`,
            `┃ ❓ Vez de @${duelo.current.split('@')[0]}:`,
            `┃ 𝄞 *${next.p}*`,
            `┗━◈`,
          ].join('\n'),
          mentions: [senderNorm, duelo.p1, duelo.p2, duelo.current]
        }, { quoted: info })
      } else {
        return reply([
          `╔━◈『 *DUELO QUIZ* 』◈`,
          `┃`,
          `┃ ❌ Resposta errada!`,
          `┃ 𝄞 *Correta »* ${duelo.pergunta.r}`,
          `┃ 𝄞 Vez de @${(duelo.current === duelo.p1 ? duelo.p2 : duelo.p1).split('@')[0]}`,
          `┗━◈`,
        ].join('\n'))
      }
    }

    // Aceitar desafio
    if (duelo?.status === 'pending' && normalizeJid(sender) === normalizeJid(duelo.p2)) {
      const pergunta = randomItem(quizPerguntas)
      duelo.status = 'active'
      duelo.pergunta = pergunta
      duelo.current = duelo.p1
      duelos.set(from, duelo)
      return columbina.sendMessage(from, {
        text: [
          `╔━◈『 *DUELO DE QUIZ INICIADO!* 』◈`,
          `┃`,
          `┃ ⚔️ @${duelo.p1.split('@')[0]} vs @${duelo.p2.split('@')[0]}`,
          `┃ 𝄞 Primeiro a 3 pontos vence!`,
          `┃`,
          `┃ ❓ *${pergunta.p}*`,
          `┃`,
          `┃ 𝄞 Vez de: @${duelo.current.split('@')[0]}`,
          `┗━◈`,
        ].join('\n'),
        mentions: [duelo.p1, duelo.p2]
      }, { quoted: info })
    }

    // Criar desafio
    const quotedCtx = info.message?.extendedTextMessage?.contextInfo
    let target = quotedCtx?.participant || quotedCtx?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'

    if (!target) return reply([
      `╔━◈『 *DUELO QUIZ* 』◈`,
      `┃`,
      `┃ ⚔️ Desafie alguém para um duelo!`,
      `┃ 𝄞 *Uso »* !dueloquiz @usuario`,
      `┗━◈`,
    ].join('\n'))

    if (duelo) return reply('❌ Já há um duelo em andamento neste grupo!')
    if (normalizeJid(target) === senderNorm) return reply('❌ Você não pode se desafiar!')

    duelos.set(from, {
      p1: senderNorm,
      p2: normalizeJid(target),
      status: 'pending',
      current: null,
      pergunta: null,
      placar: {}
    })

    setTimeout(() => {
      const d = duelos.get(from)
      if (d?.status === 'pending') duelos.delete(from)
    }, 60000)

    await reagir('⚔️')
    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *DUELO QUIZ* 』◈`,
        `┃`,
        `┃ ⚔️ @${senderNorm.split('@')[0]} desafia @${target.split('@')[0]}!`,
        `┃`,
        `┃ 𝄞 @${target.split('@')[0]}, aceita o desafio?`,
        `┃ 𝄞 Digite *!dueloquiz* para aceitar.`,
        `┃ 𝄞 Expira em 60 segundos.`,
        `┗━◈`,
      ].join('\n'),
      mentions: [senderNorm, normalizeJid(target)]
    }, { quoted: info })
  }
}
