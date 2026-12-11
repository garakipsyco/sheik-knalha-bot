'use strict'

const fs = require('fs')
const path = require('path')

const NOME_ARQUIVADO = '『 𝓐𝓻𝓺𝓾𝓲𝓿𝓪𝓭𝓸 𝓫𝔂 』乂『𝓦𝓮𝓷𝓭𝓮𝓻』乂'
const { isOwnerAny } = require('../../arquivos/js/ownerManager.js')
const DB_PATH = path.join(
  process.cwd(),
  'arquivos',
  'json',
  'grupos_arquivados.json'
)

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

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

function idsDoMembro(member) {
  if (!member) return []

  if (typeof member === 'string') {
    return member.includes('@') ? [member] : []
  }

  return [...new Set([
    member.id,
    member.jid,
    member.lid,
    member.phoneNumber
  ].filter(id => typeof id === 'string' && id.includes('@')))]
}

function numeroDoJid(jid) {
  return String(jid || '').split('@')[0].replace(/\D/g, '')
}

function jidPrincipal(member) {
  return (
    member?.id ||
    member?.jid ||
    member?.phoneNumber ||
    member?.lid ||
    ''
  )
}

function membroProtegido(member, {
  groupAdmins = [],
  botNumber = '',
  sender = ''
} = {}) {
  const ids = idsDoMembro(member)
  const numeros = new Set(ids.map(numeroDoJid).filter(Boolean))

  const adminIds = new Set(
    groupAdmins.flatMap(admin =>
      typeof admin === 'string'
        ? [admin]
        : idsDoMembro(admin)
    )
  )

  const ehAdmin = ids.some(id => adminIds.has(id))
  const ehDono = isOwnerAny(ids)

  const botNum = numeroDoJid(botNumber)
  const ehBot = Boolean(botNum && numeros.has(botNum))

  const senderNum = numeroDoJid(sender)
  const ehExecutor = Boolean(senderNum && numeros.has(senderNum))

  return ehAdmin || ehDono || ehBot || ehExecutor
}

function mensagemContagem(segundos) {
  return [
    '╔━◈『 *𝓐𝓡𝓠𝓤𝓘𝓥𝓐𝓜𝓔𝓝𝓣𝓞* 』◈',
    '┃',
    '┃ 📦 𝓔𝓼𝓽𝓮 𝓰𝓻𝓾𝓹𝓸 𝓮𝓼𝓽𝓪 𝓼𝓮𝓷𝓭𝓸 𝓪𝓻𝓺𝓾𝓲𝓿𝓪𝓭𝓸.',
    '┃',
    '┃ 🔒 𝓞 𝓰𝓻𝓾𝓹𝓸 𝓼𝓮𝓻𝓪 𝓯𝓮𝓬𝓱𝓪𝓭𝓸.',
    '┃ 👥 𝓞𝓼 𝓶𝓮𝓶𝓫𝓻𝓸𝓼 𝓬𝓸𝓶𝓾𝓷𝓼 𝓼𝓮𝓻𝓪𝓸 𝓻𝓮𝓶𝓸𝓿𝓲𝓭𝓸𝓼.',
    '┃',
    `┃ ⏳ 𝓐𝓻𝓺𝓾𝓲𝓿𝓪𝓶𝓮𝓷𝓽𝓸 𝓮𝓶 ${segundos}s...`,
    '┃',
    '┗━◈',
    NOME_ARQUIVADO
  ].join('\n')
}

module.exports = {
  name: 'arquivargp',
  description: 'Arquiva, fecha e remove membros comuns do grupo',
  category: 'admin',
  aliases: ['arquivargrupo', 'arquivargroup'],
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
    isDono,
    sender,
    groupMembers = [],
    groupAdmins = [],
    botNumber
  }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')
    if (!isBotAdm) {
      return reply('❌ Preciso ser admin para arquivar o grupo!')
    }

    try {
      await reagir('📦')

      const metadata = await columbina.groupMetadata(from)
      const membrosAtuais =
        Array.isArray(metadata?.participants) && metadata.participants.length
          ? metadata.participants
          : groupMembers

      const dados = lerDados()

      if (!dados[from]) {
        dados[from] = {
          nomeOriginal: metadata?.subject || 'Grupo sem nome',
          arquivadoEm: new Date().toISOString()
        }
        salvarDados(dados)
      }

      await columbina.groupUpdateSubject(from, NOME_ARQUIVADO)

      const enviada = await columbina.sendMessage(
        from,
        { text: mensagemContagem(30) },
        { quoted: info }
      )

      const etapas = [
        [20, 10000],
        [10, 10000],
        [5, 5000],
        [4, 1000],
        [3, 1000],
        [2, 1000],
        [1, 1000]
      ]

      for (const [segundos, espera] of etapas) {
        await sleep(espera)

        try {
          await columbina.sendMessage(from, {
            text: mensagemContagem(segundos),
            edit: enviada.key
          })
        } catch {
          await columbina.sendMessage(from, {
            text: mensagemContagem(segundos)
          })
        }
      }

      await sleep(1000)
      await columbina.groupSettingUpdate(from, 'announcement')

      const candidatos = membrosAtuais
        .filter(member => !membroProtegido(member, {
          groupAdmins,
          botNumber,
          sender
        }))
        .map(jidPrincipal)
        .filter(Boolean)

      let removidos = 0
      const falhas = []

      for (let i = 0; i < candidatos.length; i += 5) {
        const lote = candidatos.slice(i, i + 5)

        try {
          const resultado = await columbina.groupParticipantsUpdate(
            from,
            lote,
            'remove'
          )

          const respostas = Array.isArray(resultado) ? resultado : []

          if (!respostas.length) {
            removidos += lote.length
          } else {
            respostas.forEach((resposta, index) => {
              const status = String(
                resposta?.status ||
                resposta?.content?.status ||
                ''
              )

              if (!status || status === '200') {
                removidos++
              } else {
                falhas.push(lote[index] || 'desconhecido')
              }
            })
          }
        } catch {
          falhas.push(...lote)
        }

        await sleep(1200)
      }

      await columbina.sendMessage(from, {
        text: [
          '╔━◈『 *𝓐𝓡𝓠𝓤𝓘𝓥𝓐𝓓𝓞* 』◈',
          '┃',
          '┃ ✅ 𝓖𝓻𝓾𝓹𝓸 𝓪𝓻𝓺𝓾𝓲𝓿𝓪𝓭𝓸 𝓬𝓸𝓶 𝓼𝓾𝓬𝓮𝓼𝓼𝓸.',
          `┃ 🗑️ *Membros removidos »* ${removidos}`,
          `┃ ⚠️ *Falhas »* ${falhas.length}`,
          '┃',
          '┃ 👑 Dono, bot, administradores e executor',
          '┃ foram preservados.',
          '┃',
          '┗━◈',
          NOME_ARQUIVADO
        ].join('\n')
      })

      await reagir(falhas.length ? '⚠️' : '✅')
    } catch (error) {
      await reagir('❌').catch(() => {})
      return reply(`❌ Erro ao arquivar o grupo: ${error.message}`)
    }
  }
}
