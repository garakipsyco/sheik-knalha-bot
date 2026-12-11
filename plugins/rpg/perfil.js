'use strict'

const eco = require('../../database/economia.js')

function targetFrom(info, args) {
  const ctx = info?.message?.extendedTextMessage?.contextInfo
  return (
    ctx?.mentionedJid?.[0] ||
    ctx?.participant ||
    (
      args?.[0]
        ? `${String(args[0]).replace(/[@+]/g, '')}@s.whatsapp.net`
        : null
    )
  )
}

function idsDoMembro(membro) {
  return [
    membro?.phoneNumber,
    membro?.pn,
    membro?.jid,
    membro?.id,
    membro?.lid
  ].filter(Boolean)
}

function membroRelacionado(groupMembers, target) {
  if (!Array.isArray(groupMembers) || !target) return null

  return groupMembers.find(membro =>
    idsDoMembro(membro).some(id => String(id) === String(target))
  ) || null
}

async function obterFotoPerfil(bot, candidatos = []) {
  const vistos = new Set()

  for (const jid of candidatos) {
    if (!jid || vistos.has(jid)) continue
    vistos.add(jid)

    try {
      const url = await bot.profilePictureUrl(jid, 'image')
      if (url) {
        return { url, jid }
      }
    } catch {}
  }

  return null
}

module.exports = {
  name: 'perfil',
  description: 'Mostra o perfil econômico de um membro',
  category: 'rpg',

  async execute({
    columbina,
    from,
    info,
    args = [],
    reply,
    reagir,
    isGroup,
    sender,
    senderAlt,
    senderResolvido,
    pushname,
    groupMembers = []
  }) {
    if (!isGroup) {
      return reply('❌ Este comando funciona em grupos.')
    }

    const target = targetFrom(info, args)

    let key
    let name
    let mention
    let membro = null
    let candidatosFoto = []

    if (target) {
      membro = membroRelacionado(groupMembers, target)

      candidatosFoto = [
        target,
        ...idsDoMembro(membro)
      ].filter(Boolean)

      key = eco.normalizeIdentity(
        membro?.phoneNumber,
        membro?.pn,
        membro?.jid,
        membro?.id,
        membro?.lid,
        target
      )

      name =
        membro?.notify ||
        membro?.name ||
        membro?.verifiedName ||
        target.split('@')[0]

      // Para mencionar, preserva o JID que veio na marcação.
      mention = target
    } else {
      key = eco.normalizeIdentity(
        senderResolvido,
        senderAlt,
        sender
      )

      name = pushname || 'Usuário'
      mention = sender

      candidatosFoto = [
        senderResolvido,
        senderAlt,
        sender,
        info?.key?.participantAlt,
        info?.key?.participant,
        info?.key?.remoteJidAlt,
        info?.key?.remoteJid
      ].filter(Boolean)
    }

    const conta = eco.ensureAccount(from, key, name)
    const level = Math.max(1, Math.floor(conta.xp / 500) + 1)

    const texto = [
      '╔━◈『 *PERFIL ECONÔMICO* 』◈',
      '┃',
      `┃ 👤 *@${String(mention).split('@')[0]}*`,
      `┃ 💼 *Profissão »* ${conta.job}`,
      conta.job_id ? `┃ 🪪 *Cargo »* ${eco.careerRankName(conta)}` : null,
      `┃ 📈 *Nível geral »* ${level}`,
      `┃ ⭐ *XP geral »* ${conta.xp}`,
      conta.job_id ? `┃ 📚 *XP profissional »* ${conta.job_xp}` : null,
      '┃',
      `┃ 💵 *Carteira »* ${eco.fmt(conta.wallet)}`,
      `┃ 🏦 *Banco »* ${eco.fmt(conta.bank)}`,
      `┃ 💰 *Patrimônio »* ${eco.fmt(conta.wallet + conta.bank)}`,
      '┃',
      `┃ 🧰 *Turnos totais »* ${conta.worked_count}`,
      conta.job_id ? `┃ 🏢 *Turnos na carreira »* ${conta.job_worked}` : null,
      `┃ 💵 *Total recebido »* ${eco.fmt(conta.total_earned)}`,
      `┃ 🥷 *Roubos bem-sucedidos »* ${conta.successful_robberies}`,
      `┃ 🚨 *Roubos fracassados »* ${conta.failed_robberies}`,
      '┗━◈'
    ].filter(Boolean).join('\n')

    await reagir('👤').catch(() => {})

    // Tenta PN, JID e LID relacionados. Isso é importante porque
    // profilePictureUrl pode aceitar uma identidade e recusar outra.
    const foto = await obterFotoPerfil(
      columbina,
      candidatosFoto
    )

    if (foto?.url) {
      try {
        return await columbina.sendMessage(
          from,
          {
            image: { url: foto.url },
            caption: texto,
            mentions: [mention].filter(Boolean)
          },
          { quoted: info }
        )
      } catch {
        // Se a URL da foto expirar entre a consulta e o envio,
        // continua abaixo e manda o perfil normalmente.
      }
    }

    return columbina.sendMessage(
      from,
      {
        text: texto,
        mentions: [mention].filter(Boolean)
      },
      { quoted: info }
    )
  }
}
