'use strict'

const fs = require('fs')
const path = require('path')

const DB_PATH = path.join(
  process.cwd(),
  'arquivos',
  'json',
  'grupos_arquivados.json'
)

function lerDados() {
  try {
    if (!fs.existsSync(DB_PATH)) return {}
    const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'))
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

function salvarDados(data) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8')
}

module.exports = {
  name: 'desarquivargp',
  description: 'Restaura o nome e reabre o grupo',
  category: 'admin',
  aliases: ['desarquivargrupo'],
  needBotAdmin: true,

  async execute({
    columbina,
    from,
    info,
    reply,
    reagir,
    isGroup,
    isAdm,
    isBotAdm,
    isDono
  }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')
    if (!isBotAdm) {
      return reply('❌ Preciso ser admin para desarquivar o grupo!')
    }

    const dados = lerDados()
    const registro = dados[from]

    if (!registro?.nomeOriginal) {
      return reply('❌ Nome original não encontrado.')
    }

    try {
      await reagir('⏳')

      await columbina.groupUpdateSubject(from, registro.nomeOriginal)
      await columbina.groupSettingUpdate(from, 'not_announcement')

      delete dados[from]
      salvarDados(dados)

      await columbina.sendMessage(from, {
        text: [
          '╔━◈『 *𝓓𝓔𝓢𝓐𝓡𝓠𝓤𝓘𝓥𝓐𝓓𝓞* 』◈',
          '┃',
          '┃ ✅ 𝓖𝓻𝓾𝓹𝓸 𝓻𝓮𝓪𝓫𝓮𝓻𝓽𝓸.',
          `┃ 𝄞 *Nome restaurado »* ${registro.nomeOriginal}`,
          '┃',
          '┃ ⚠️ Membros removidos não são',
          '┃ readicionados automaticamente.',
          '┗━◈'
        ].join('\n')
      }, { quoted: info })

      await reagir('✅')
    } catch (error) {
      await reagir('❌').catch(() => {})
      return reply(`❌ Erro ao desarquivar: ${error.message}`)
    }
  }
}
