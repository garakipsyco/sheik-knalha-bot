module.exports = {
  name: 'enquete',
  description: 'Cria uma enquete no grupo',
  category: 'cmds-aleatorios',
  aliases: ['poll', 'votacao'],
  async execute({ columbina, from, info, q, reply, isGroup, isAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores podem criar enquetes!')

    if (!q) return reply([
      `╔━◈『 *ENQUETE* 』◈`,
      `┃`,
      `┃ 𝄞 *Como usar:*`,
      `┃ !enquete Pergunta? | Opção 1 | Opção 2`,
      `┃`,
      `┃ 𝄞 *Exemplo:*`,
      `┃ !enquete Melhor? | Cachorro | Gato | Peixe`,
      `┗━◈`,
    ].join('\n'))

    const partes = q.split('|').map(p => p.trim()).filter(Boolean)
    if (partes.length < 3) return reply('❗ Informe a pergunta e pelo menos 2 opções separadas por |')

    const [pergunta, ...opcoes] = partes
    if (opcoes.length > 12) return reply('❌ Máximo de 12 opções!')

    try {
      await columbina.sendMessage(from, {
        poll: { name: pergunta, values: opcoes, selectableCount: 1 }
      }, { quoted: info })
    } catch (e) {
      reply(`❌ Erro ao criar enquete: ${e.message}`)
    }
  }
}
