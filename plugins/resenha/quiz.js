const quizPerguntas = [
  { p: 'Qual a capital do Brasil?', r: 'brasília', op: ['São Paulo', 'Rio de Janeiro', 'Brasília', 'Salvador'] },
  { p: 'Quanto é 7 × 8?', r: '56', op: ['42', '56', '63', '48'] },
  { p: 'Qual o maior planeta do sistema solar?', r: 'júpiter', op: ['Saturno', 'Júpiter', 'Urano', 'Netuno'] },
  { p: 'Qual o elemento químico do ouro?', r: 'au', op: ['Au', 'Ag', 'Fe', 'Cu'] },
  { p: 'Em que país nasceu o futebol?', r: 'inglaterra', op: ['Brasil', 'Argentina', 'Inglaterra', 'Alemanha'] },
  { p: 'Quantos lados tem um hexágono?', r: '6', op: ['5', '6', '7', '8'] },
  { p: 'Quem escreveu Dom Casmurro?', r: 'machado de assis', op: ['José de Alencar', 'Machado de Assis', 'Carlos Drummond', 'Clarice Lispector'] },
  { p: 'Qual o oceano mais extenso do mundo?', r: 'pacífico', op: ['Atlântico', 'Pacífico', 'Índico', 'Ártico'] },
  { p: 'Quantos estados tem o Brasil?', r: '26', op: ['24', '25', '26', '27'] },
  { p: 'Qual é o metal mais leve?', r: 'lítio', op: ['Alumínio', 'Lítio', 'Ferro', 'Titânio'] },
]

const partidas = new Map()

module.exports = {
  name: 'quiz',
  description: 'Inicia uma partida de quiz',
  category: 'resenha',
  aliases: ['trivia'],
  async execute({ columbina, from, info, args, q, reply, isGroup, sender }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')

    const cmd = (args[0] || '').toLowerCase()
    const partida = partidas.get(from)

    if (partida) {
      const resposta = q.trim().toLowerCase()
      const respostaCorreta = partida.resposta.toLowerCase()
      if (resposta === respostaCorreta || resposta.includes(respostaCorreta)) {
        const num = sender.split('@')[0]
        partidas.delete(from)
        return columbina.sendMessage(from, {
          text: [
            `╔━◈『 *QUIZ — CORRETO!* 』◈`,
            `┃`,
            `┃ ✅ @${num} acertou!`,
            `┃ 𝄞 *Resposta »* ${partida.resposta}`,
            `┃ 𝄞 *Pontos   »* +10 ⭐`,
            `┗━◈`,
          ].join('\n'),
          mentions: [sender]
        }, { quoted: info })
      } else {
        return reply([
          `╔━◈『 *QUIZ — ERRADO!* 』◈`,
          `┃`,
          `┃ ❌ Resposta incorreta!`,
          `┃ 𝄞 *Correta »* ${partida.resposta}`,
          `┃ 𝄞 Use !quiz para nova pergunta.`,
          `┗━◈`,
        ].join('\n'))
      }
    }

    if (cmd === 'parar') {
      if (partidas.has(from)) {
        partidas.delete(from)
        return reply([
          `╔━◈『 *QUIZ* 』◈`,
          `┃`,
          `┃ 𝄞 Quiz encerrado!`,
          `┗━◈`,
        ].join('\n'))
      }
      return reply('ℹ️ Nenhum quiz em andamento!')
    }

    const idx = Math.floor(Math.random() * quizPerguntas.length)
    const q2 = quizPerguntas[idx]
    const ops = [...q2.op].sort(() => Math.random() - 0.5)

    partidas.set(from, { resposta: q2.r, timeoutAt: Date.now() + 60000 })
    setTimeout(() => { partidas.delete(from) }, 60000)

    const opStr = ops.map((op, i) => `┃ 𝄞 ${['A','B','C','D'][i]}. ${op}`).join('\n')
    columbina.sendMessage(from, {
      text: [
        `╔━◈『 *QUIZ* 』◈`,
        `┃`,
        `┃ ❓ *${q2.p}*`,
        `┃`,
        opStr,
        `┃`,
        `┃ 𝄞 ⏱️ 60 segundos para responder!`,
        `┗━◈`,
      ].join('\n')
    }, { quoted: info })
  }
}
