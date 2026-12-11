'use strict'

const fs = require('fs')
const path = require('path')
const { listBotAdmins } = require('../../database/db.js')

const TEMP_FILE = path.resolve(
  __dirname,
  '../../arquivos/json/botadm_temporarios.json'
)

function carregarTemporarios() {
  try {
    if (!fs.existsSync(TEMP_FILE)) return {}
    const data = JSON.parse(fs.readFileSync(TEMP_FILE, 'utf8'))
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

function salvarTemporarios(data) {
  fs.mkdirSync(path.dirname(TEMP_FILE), { recursive: true })
  fs.writeFileSync(TEMP_FILE, JSON.stringify(data, null, 2), 'utf8')
}

function idsDoParticipante(participante) {
  if (!participante) return []
  if (typeof participante === 'string') return [participante]

  return [...new Set([
    participante.id,
    participante.jid,
    participante.lid,
    participante.phoneNumber,
    participante.pn
  ].filter(Boolean))]
}

function numero(jid) {
  return String(jid || '').split('@')[0].replace(/\D/g, '')
}

function mesmoUsuario(a, b) {
  if (!a || !b) return false
  if (a === b) return true

  const aLid = String(a).endsWith('@lid')
  const bLid = String(b).endsWith('@lid')
  if (aLid || bLid) return false

  const na = numero(a)
  const nb = numero(b)
  return Boolean(na && nb && na === nb)
}

function encontrarParticipantePorBotAdm(participantes, botAdmId) {
  return (participantes || []).find(participante =>
    idsDoParticipante(participante).some(id =>
      id === botAdmId || mesmoUsuario(id, botAdmId)
    )
  ) || null
}

async function promoverBotAdminsTemporariamente(columbina, from) {
  const registros = listBotAdmins(from)
  if (!registros.length) return { promovidos: [], ignorados: 0 }

  const metadata = await columbina.groupMetadata(from)
  const participantes = metadata?.participants || []
  const promovidos = []
  const jaTratados = new Set()
  let ignorados = 0

  for (const registro of registros) {
    const participante = encontrarParticipantePorBotAdm(
      participantes,
      registro.user_id
    )

    if (!participante) {
      ignorados++
      continue
    }

    const jid =
      participante.id ||
      participante.jid ||
      participante.phoneNumber ||
      participante.lid

    if (!jid || jaTratados.has(jid)) continue
    jaTratados.add(jid)

    const jaEraAdmin =
      participante.admin === 'admin' ||
      participante.admin === 'superadmin'

    // Admin real nunca será marcado como temporário.
    if (jaEraAdmin) continue

    try {
      await columbina.groupParticipantsUpdate(from, [jid], 'promote')
      promovidos.push(jid)
    } catch {
      ignorados++
    }
  }

  const temporarios = carregarTemporarios()
  temporarios[from] = {
    promovidos,
    criadoEm: new Date().toISOString()
  }
  salvarTemporarios(temporarios)

  return { promovidos, ignorados }
}

async function rebaixarBotAdminsTemporarios(columbina, from) {
  const temporarios = carregarTemporarios()
  const registro = temporarios[from]
  const promovidos = Array.isArray(registro?.promovidos)
    ? registro.promovidos
    : []

  if (!promovidos.length) {
    delete temporarios[from]
    salvarTemporarios(temporarios)
    return { rebaixados: 0, falhas: 0 }
  }

  let rebaixados = 0
  let falhas = 0

  // Só rebaixa quem foi promovido pelo próprio sistema ao fechar.
  for (const jid of promovidos) {
    try {
      await columbina.groupParticipantsUpdate(from, [jid], 'demote')
      rebaixados++
    } catch {
      falhas++
    }
  }

  delete temporarios[from]
  salvarTemporarios(temporarios)

  return { rebaixados, falhas }
}

module.exports = {
  name: 'grupo',
  description: 'Abre ou fecha o grupo',
  category: 'admin',
  aliases: ['gp', 'fechar', 'abrir'],
  needBotAdmin: true,

  async execute({
    columbina,
    from,
    args,
    command,
    reply,
    reagir,
    isGroup,
    isAdm,
    isBotAdm,
    isDono
  }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    if (!isAdm && !isDono()) return reply('❌ Apenas administradores!')
    if (!isBotAdm) return reply('❌ Preciso ser admin para isso!')

    await reagir('⏳')

    const comando = String(command || '').toLowerCase()
    let acao = String(args?.[0] || '').toLowerCase()

    // Faz os aliases !abrir e !fechar funcionarem diretamente.
    if (!acao && comando === 'abrir') acao = 'abrir'
    if (!acao && comando === 'fechar') acao = 'fechar'

    if (acao === 'a' || acao === 'abrir' || acao === 'open') {
      try {
        // Primeiro reabre para evitar deixar os botadm sem fala caso uma
        // despromoção individual falhe.
        await columbina.groupSettingUpdate(from, 'not_announcement')
        const temp = await rebaixarBotAdminsTemporarios(columbina, from)

        await reagir(temp.falhas ? '⚠️' : '✅')

        return reply([
          '╔━◈『 *GRUPO ABERTO* 』◈',
          '┃',
          '┃ 🔓 Todos podem enviar mensagens!',
          `┃ 𝄞 *Botadm temporários rebaixados »* ${temp.rebaixados}`,
          temp.falhas
            ? `┃ 𝄞 *Falhas ao rebaixar »* ${temp.falhas}`
            : null,
          '┗━◈'
        ].filter(Boolean).join('\n'))
      } catch (e) {
        await reagir('❌').catch(() => {})
        return reply(`❌ Erro ao abrir o grupo: ${e.message}`)
      }
    }

    if (acao === 'f' || acao === 'fechar' || acao === 'close') {
      try {
        // Promove antes de fechar, garantindo que os botadm possam falar
        // imediatamente quando o modo "somente admins" for ativado.
        const temp = await promoverBotAdminsTemporariamente(columbina, from)
        await columbina.groupSettingUpdate(from, 'announcement')

        await reagir(temp.ignorados ? '⚠️' : '✅')

        return reply([
          '╔━◈『 *GRUPO FECHADO* 』◈',
          '┃',
          '┃ 🔒 Apenas admins podem enviar mensagens.',
          `┃ 🛡️ *Botadm promovidos temporariamente »* ${temp.promovidos.length}`,
          temp.ignorados
            ? `┃ 𝄞 *Não resolvidos/falhas »* ${temp.ignorados}`
            : null,
          '┃',
          '┃ Ao reabrir, somente esses admins',
          '┃ temporários serão rebaixados.',
          '┗━◈'
        ].filter(Boolean).join('\n'))
      } catch (e) {
        await reagir('❌').catch(() => {})
        return reply(`❌ Erro ao fechar o grupo: ${e.message}`)
      }
    }

    return reply([
      '╔━◈『 *GRUPO* 』◈',
      '┃',
      '┃ 𝄞 *!grupo a* — abrir para todos',
      '┃ 𝄞 *!grupo f* — fechar (só admins)',
      '┃ 𝄞 *!abrir* — abrir diretamente',
      '┃ 𝄞 *!fechar* — fechar diretamente',
      '┗━◈'
    ].join('\n'))
  }
}
