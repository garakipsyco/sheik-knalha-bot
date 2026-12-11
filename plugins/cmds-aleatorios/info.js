module.exports = {
  name: 'info',
  description: 'Informações do grupo ou usuário',
  category: 'cmds-aleatorios',
  aliases: ['grupoinfo', 'ginfo'],
  async execute({ columbina, from, info, reply, isGroup, groupName, groupDesc, groupMembers }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')

    try {
      const meta = await columbina.groupMetadata(from)
      const admins = (meta.participants || []).filter(p => p.admin).length
      const membros = (meta.participants || []).length
      const criacao = meta.creation
        ? new Date(meta.creation * 1000).toLocaleDateString('pt-BR')
        : 'N/A'

      const linhas = [
        `╔━◈『 *INFORMAÇÕES DO GRUPO* 』◈`,
        `┃`,
        `┃ 𝄞 *Nome     »* ${meta.subject || groupName}`,
        `┃ 𝄞 *Criado   »* ${criacao}`,
        `┃ 𝄞 *Membros  »* ${membros}`,
        `┃ 𝄞 *Admins   »* ${admins}`,
      ]

      if (meta.desc) linhas.push(`┃ 𝄞 *Descrição »* ${meta.desc}`)
      linhas.push(`┗━◈`)

      reply(linhas.join('\n'))
    } catch (e) {
      reply(`❌ Erro: ${e.message}`)
    }
  }
}
