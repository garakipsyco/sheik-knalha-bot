const { getPhoneNumberFromId, getMemberName } = require('../../arquivos/js/exports.js')
const { convertWhatsAppUser } = require('../../arquivos/js/userManager.js')

function numeroDoJid(valor) {
  return String(valor || '')
    .split('@')[0]
    .split(':')[0]
    .replace(/\D/g, '')
}

function jidsDoMembro(membro) {
  if (!membro) return []
  return [
    membro.id,
    membro.jid,
    membro.lid,
    membro.phoneNumber,
    membro.pn
  ].filter(valor => typeof valor === 'string' && valor)
}

function ehJidTelefone(jid) {
  const valor = String(jid || '')
  return valor.endsWith('@s.whatsapp.net') && !valor.endsWith('@lid')
}

function resolverJidTelefone(jid, membro, membros) {
  const candidatos = [
    membro?.phoneNumber,
    membro?.pn,
    ...jidsDoMembro(membro).filter(ehJidTelefone),
    jid
  ]

  try {
    candidatos.push(getPhoneNumberFromId(jid, membros))
  } catch {}

  for (const candidato of candidatos.filter(Boolean)) {
    const convertido = convertWhatsAppUser(candidato, 'jid') || candidato
    if (ehJidTelefone(convertido)) return convertido
  }
  return null
}

function localizarMembro(alvo, membros) {
  const alvoOriginal = String(alvo || '')
  const alvoTelefone = resolverJidTelefone(alvoOriginal, null, membros)
  const numeroAlvo = numeroDoJid(alvoTelefone)

  return (membros || []).find(membro => {
    const ids = jidsDoMembro(membro)
    if (ids.includes(alvoOriginal)) return true

    const telefoneMembro = resolverJidTelefone(ids[0], membro, membros)
    return numeroAlvo && numeroDoJid(telefoneMembro) === numeroAlvo
  }) || null
}

function correspondeAoMembro(identidade, membro, jidTelefone) {
  const valor = String(identidade || '')
  if (!valor) return false
  if (jidsDoMembro(membro).includes(valor)) return true

  // LID só é comparado de forma exata. Seus dígitos não são telefone.
  if (valor.endsWith('@lid')) return false
  const numeroIdentidade = numeroDoJid(valor)
  const numeroTelefone = numeroDoJid(jidTelefone)
  return Boolean(numeroIdentidade && numeroTelefone && numeroIdentidade === numeroTelefone)
}

function nomeSeguroDoMembro(jidTelefone, jidRemocao, membros) {
  let nome = ''
  try {
    nome = String(getMemberName(jidTelefone || jidRemocao, membros) || '').trim()
  } catch {}

  const lid = String(jidRemocao || '').endsWith('@lid')
    ? numeroDoJid(jidRemocao)
    : ''
  if (!nome || nome === jidRemocao || (lid && nome.includes(lid))) return ''
  return nome
}

function chaveDaMensagemCitada(info, grupoId) {
  const contexto = info?.message?.extendedTextMessage?.contextInfo

  // Só existe exclusão automática quando !ban foi enviado RESPONDENDO
  // uma mensagem. Marcar @usuario sem citar mensagem não apaga nada.
  if (!contexto?.quotedMessage || !contexto?.stanzaId) return null

  const participante =
    contexto.participant ||
    contexto.participantAlt ||
    contexto.remoteJid ||
    null

  const chave = {
    remoteJid: grupoId,
    fromMe: false,
    id: contexto.stanzaId
  }

  if (participante) {
    chave.participant = participante
  }

  return chave
}

async function apagarMensagemCitada(columbina, grupoId, info) {
  const chave = chaveDaMensagemCitada(info, grupoId)
  if (!chave) return { tentou: false, apagou: false }

  try {
    await columbina.sendMessage(grupoId, {
      delete: chave
    })

    return { tentou: true, apagou: true }
  } catch (erro) {
    // Falhar ao apagar a mensagem não deve impedir o banimento.
    // Isso pode acontecer se a mensagem já tiver sido apagada ou se o
    // WhatsApp recusar a operação por alguma limitação temporária.
    console.error('[BAN][DELETE]', erro?.message || erro)
    return {
      tentou: true,
      apagou: false,
      erro
    }
  }
}

module.exports = {
  name: 'ban',
  description: 'Remove um membro do grupo',
  category: 'admin',
  aliases: ['kick', 'expulsar'],
  needBotAdmin: true,
  async execute({ columbina, from, info, args, reply, reagir, isGroup, isAdm, isBotAdm, isDono, sender, groupMembers, botNumber, donoJid }) {
    if (!isGroup) return reply('❌ Este comando só funciona em grupos!')
    const dono = typeof isDono === 'function' ? isDono() : Boolean(isDono)
    if (!isAdm && !dono) return reply('❌ Apenas administradores podem usar este comando!')
    if (!isBotAdm) return reply('❌ Preciso ser admin do grupo para isso!')

    const quoted = info.message?.extendedTextMessage?.contextInfo
    let target = quoted?.participant || quoted?.mentionedJid?.[0]
    if (!target && args[0]) target = args[0].replace(/[@+]/g, '') + '@s.whatsapp.net'
    if (!target) return reply('❗ Marque um usuário ou responda a mensagem dele com !ban!')

    const targetJid = convertWhatsAppUser(target, 'jid') || target
    const membroAlvo = localizarMembro(targetJid, groupMembers)
    if (!membroAlvo) return reply('❌ Usuário não encontrado no grupo!')

    // Mantém o ID real do metadata para a ação e para a menção reconhecida
    // pelo grupo, mas resolve um JID telefônico separado para o texto.
    const targetRealJid = membroAlvo.id || membroAlvo.jid || membroAlvo.lid || targetJid
    const targetPhoneJid = resolverJidTelefone(targetJid, membroAlvo, groupMembers)
    const targetPhoneNum = numeroDoJid(targetPhoneJid)
    const botJid = botNumber || columbina?.user?.id
    const donoJidNorm = donoJid

    if (correspondeAoMembro(botJid, membroAlvo, targetPhoneJid)) {
      await reagir('❌')
      return reply('❌ Não posso me banir!')
    }
    if (correspondeAoMembro(donoJidNorm, membroAlvo, targetPhoneJid)) {
      await reagir('❌')
      return reply('❌ Não posso banir o dono do bot!')
    }
    if (correspondeAoMembro(sender, membroAlvo, targetPhoneJid) && !dono) {
      await reagir('❌')
      return reply('❌ Você não pode se banir!')
    }

    const isTargetAdmin = membroAlvo.admin === 'admin' || membroAlvo.admin === 'superadmin'
    if (isTargetAdmin && !dono) {
      await reagir('❌')
      return reply('❌ Não posso banir um administrador!')
    }

    try {
      await reagir('⚠️')
      const nome = nomeSeguroDoMembro(targetPhoneJid, targetRealJid, groupMembers)
      const identificacao = targetPhoneNum
        ? `${nome ? `${nome} (` : ''}@${targetPhoneNum}${nome ? ')' : ''}`
        : (nome || 'O usuário marcado')
      // Em grupos que usam LID, o WhatsApp reconhece o participante pelo
      // targetRealJid. Incluímos também o JID telefônico para compatibilidade
      // com clientes/versões antigas, sem mostrar os dígitos do LID no texto.
      const jidsNotificacao = [...new Set(
        [targetRealJid, targetPhoneJid].filter(Boolean)
      )]

      // Se o admin usou !ban RESPONDENDO uma mensagem, apaga primeiro
      // exatamente a mensagem citada e depois remove o autor dela.
      //
      // Exemplo:
      // [responde uma mensagem problemática]
      // !ban
      //
      // Resultado:
      // 1. mensagem citada é apagada;
      // 2. autor da mensagem é removido do grupo.
      const exclusao = await apagarMensagemCitada(columbina, from, info)

      await columbina.sendMessage(from, {
        text:
          `🔨 ${identificacao} está sendo removido...` +
          (exclusao.tentou
            ? (exclusao.apagou ? `\n🗑️ Mensagem citada apagada.` : `\n⚠️ Não consegui apagar a mensagem citada.`)
            : ''),
        mentions: jidsNotificacao
      })

      await new Promise(r => setTimeout(r, 500))
      await columbina.groupParticipantsUpdate(from, [targetRealJid], 'remove')
      await reagir('✅')
    } catch (e) {
      await reagir('❌')
      reply(`❌ Erro ao banir: ${e.message}`)
    }
  }
}
