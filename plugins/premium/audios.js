const fs = require('fs')

const audiosDisponiveis = {
  'peste':      'arquivos/audio/peste.mp3',
  'gloria':     'arquivos/audio/gloria.mp3',
  'armando':    'arquivos/audio/armando.mp3',
  'duvida':     'arquivos/audio/duvida.mp3',
  'bloquear':   'arquivos/audio/bloquear.mp3',
  'costa':      'arquivos/audio/costa.mp3',
  'paciencia':  'arquivos/audio/paciencia.mp3',
  'superbone':  'arquivos/audio/superbone.mp3',
}

const nomes = Object.keys(audiosDisponiveis)

module.exports = {
  name: 'audios',
  description: 'Lista os áudios disponíveis',
  category: 'premium',
  aliases: nomes,
  async execute({ columbina, from, info, command, reply, reagir }) {
    const cmd = command.toLowerCase()

    if (cmd === 'audios') {
      const lista = nomes.map(n => `┃ 𝄞 !${n}`).join('\n')
      return reply([
        `╔━◈『 *ÁUDIOS PREMIUM* 』◈`,
        `┃`,
        lista,
        `┃`,
        `┃ 𝄞 *Total »* ${nomes.length} áudios`,
        `┗━◈`,
      ].join('\n'))
    }

    const filePath = audiosDisponiveis[cmd]
    if (!filePath || !fs.existsSync(filePath)) {
      return reply([
        `╔━◈『 *ÁUDIOS PREMIUM* 』◈`,
        `┃`,
        `┃ ❌ Áudio *${cmd}* não encontrado!`,
        `┃ 𝄞 Coloque o arquivo em: ${filePath || `arquivos/audio/${cmd}.mp3`}`,
        `┗━◈`,
      ].join('\n'))
    }

    try {
      await reagir('🎵')
      const audioBuffer = fs.readFileSync(filePath)
      await columbina.sendMessage(from, {
        audio: audioBuffer,
        mimetype: 'audio/mpeg',
        ptt: true
      }, { quoted: info })
    } catch (e) {
      await reagir('❌')
      reply(`❌ Erro ao enviar áudio: ${e.message}`)
    }
  }
}
