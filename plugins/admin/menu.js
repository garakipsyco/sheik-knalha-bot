const fs = require('fs')
const path = require('path')
module.exports = {
  name: 'menu', description: 'Exibe os comandos administrativos da Sheik Knalha', category: 'admin', aliases: ['ajuda', 'help'],
  async execute({ columbina, from, info, reply, prefix, config }) {
    const texto = [
      `🧚 *${config.NomeDoBot || 'Sheik Knalha'} — Administração*`,
      '',
      '*Proteção automática:*',
      '• Links de membros são apagados e recebem um aviso.',
      '• Administradores podem divulgar links.',
      '• Boas-vindas desativadas.',
      '',
      '*Comandos disponíveis:*',
      `• ${prefix}menu — este menu`,
      `• ${prefix}status — estado da proteção`,
      `• ${prefix}antilink — consultar proteção`,
      `• ${prefix}apagar — responder a uma mensagem para apagá-la`,
      `• ${prefix}grupo abrir — permitir mensagens`,
      `• ${prefix}grupo fechar — somente admins enviam mensagens`,
      '',
      'A moderação automática funciona sem comandos, desde que a Sheik Knalha seja administradora do grupo.'
    ].join('\n')
    const img = path.resolve(__dirname, '../../arte/logo.png')
    if (fs.existsSync(img)) return columbina.sendMessage(from, { image: fs.readFileSync(img), caption: texto }, { quoted: info })
    return reply(texto)
  }
}
