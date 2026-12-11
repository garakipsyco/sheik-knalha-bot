/**
 * ╔══════════════════════════════════════════╗
 * ║           SHEIK KNALHA - Bot WhatsApp     ║
 * ║  Base: Hiyuki Supreme V1 (MisheruModz)   ║
 * ║  Comandos: Cleiton (migrados)            ║
 * ║  Integração: API TedzinhoBot (opcional)  ║
 * ╚══════════════════════════════════════════╝
 */

const fs = require('fs')
const path = require('path')
const chokidar = require('chokidar')
const config = JSON.parse(fs.readFileSync('./database/config.json', 'utf8').replace(/^\uFEFF/, ''))
const GerenciadorDeCmds = require('./comandos.js')
const startConnection = require('./conexao.js')
const { AddWhatsAppuser, convertWhatsAppUser, getname } = require('./arquivos/js/userManager.js')
const { getGroupAdmins, getMembros, getPhoneNumberFromId, getMemberName, getFileBuffer, sleep, fetchJson, getRandom, addNumberMais, identArroba, inputToJid, normalizeJid } = require('./arquivos/js/exports.js')
const { CyanLog, RedLog, GreenLog } = require('./arquivos/js/logger.js')
const sheikChat = (() => { try { return require('./arquivos/js/sheikChat.js') } catch { return null } })()
const { processarRespostaInterativa } = require('./arquivos/js/menuResponder.js')
const { sendImageAsSticker2, sendVideoAsSticker2 } = require('./arquivos/js/exif2.js')
const { recordActivity, getActiveMute, isBotAdmin } = require('./database/db.js')
const {
  isOwner,
  isOwnerInGroup,
  isOwnerFromMessageKey
} = require('./arquivos/js/ownerManager.js')

let gerenciadorComandos = null

const donoJid = identArroba(config.NumeroDoDono)

// LID do dono — lido direto do config.json (campo LidDoDono)
const donoLidJid = config.LidDoDono || null

let sock = null
global.botLigado = true

// ===================== MONITORAMENTO DE ARQUIVOS CRÍTICOS =====================
const criticalFiles = ['./index.js', './database/config.json', './conexao.js', './comandos.js']
const criticalWatcher = chokidar.watch(criticalFiles, { persistent: true, ignoreInitial: true, awaitWriteFinish: true })

criticalWatcher.on('change', (filePath) => {
  const fileName = path.basename(filePath)
  CyanLog(`Arquivo crítico alterado: ${fileName} — reiniciando em 2 segundos...`)
  if (sock) {
    try {
      sock.sendMessage(donoJid, { text: `🔄 *Arquivo crítico alterado:* \`${fileName}\`\nBot reiniciando em 2 segundos...` }).catch(() => {})
    } catch {}
  }
  setTimeout(() => process.exit(0), 2000)
})

// ===================== MONITORAMENTO DE PLUGINS (hot reload) =====================
const watcher = chokidar.watch('./plugins', { persistent: true, ignoreInitial: true, depth: 99, awaitWriteFinish: true })

watcher.on('add', (filePath) => {
  if (!filePath.endsWith('.js')) return
  CyanLog(`Novo plugin detectado: ${path.basename(filePath)}`)
  try { if (gerenciadorComandos) gerenciadorComandos.carregarPlugins() } catch (e) { RedLog(`Erro recarregar: ${e.message}`) }
})

watcher.on('change', (filePath) => {
  if (!filePath.endsWith('.js')) return
  CyanLog(`Plugin modificado: ${path.basename(filePath)}`)
  try { if (gerenciadorComandos) gerenciadorComandos.carregarPlugins() } catch (e) { RedLog(`Erro recarregar: ${e.message}`) }
})

watcher.on('unlink', (filePath) => {
  if (!filePath.endsWith('.js')) return
  CyanLog(`Plugin removido: ${path.basename(filePath)}`)
  try { if (gerenciadorComandos) gerenciadorComandos.carregarPlugins() } catch (e) { RedLog(`Erro recarregar: ${e.message}`) }
})

// ===================== HELPERS =====================
const reply = (text, from, info, botSock = sock) =>
  botSock.sendMessage(from, { text }, { quoted: info })

const reagir = (emoji, from, info, botSock = sock) =>
  botSock.sendMessage(from, { react: { text: emoji, key: info.key } })

const mencionarIMG = async (teks, Url, info, from, botSock) => {
  await botSock.sendMessage(from, { image: { url: Url }, caption: teks }, { quoted: info })
}

const AudioMisheru = async (source, info, from, botSock = sock) => {
  try {
    const audioBuffer = fs.readFileSync(source)
    await botSock.sendMessage(from, { audio: audioBuffer, mimetype: 'audio/mpeg' }, { quoted: info })
  } catch {}
}

const isDono = (sender, participantes = [], messageKey = null) => {
  // Primeiro verifica todas as identidades entregues pelo Baileys.
  // Em PV: remoteJid pode ser @lid e remoteJidAlt contém o telefone.
  // Em grupo: participant pode ser @lid e participantAlt contém o telefone.
  if (messageKey && isOwnerFromMessageKey(messageKey, config)) return true

  if (isOwner(sender, config)) return true
  return isOwnerInGroup(sender, participantes, config)
}

// ===================== PROCESSADOR DE MENSAGENS =====================
async function processMessage({ messages }, botSock) {
  const info = messages[0]
  if (!info || !info.message || info.key.fromMe) return

  const from = info.key.remoteJid
  const isGroup = from.endsWith('@g.us')

  // Identidade principal pode vir em formato LID.
  const sender = isGroup
    ? (info.key.participant || info.key.remoteJid)
    : info.key.remoteJid

  // Baileys/SystemZero fornece a identidade telefônica paralela.
  // participantAlt = grupos | remoteJidAlt = PV.
  const senderAlt = isGroup
    ? (info.key.participantAlt || info.key.remoteJidAlt || '')
    : (info.key.remoteJidAlt || info.key.participantAlt || '')

  const pushname = info.pushName || 'Usuário'

  const tipo = Object.keys(info.message)[0]
  const budy = (
    info.message.conversation ||
    info.message.extendedTextMessage?.text ||
    info.message.imageMessage?.caption ||
    info.message.videoMessage?.caption ||
    info.message.buttonsResponseMessage?.selectedButtonId ||
    info.message.listResponseMessage?.singleSelectReply?.selectedRowId ||
    info.message.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
    || ''
  ).trim()

  if (isGroup) {
    const isMedia = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'].includes(tipo)
    try { recordActivity(from, sender, isMedia) } catch {}
  }

  await AddWhatsAppuser(botSock, info)

  // Verifica o tipo de mute ativo.
  // mute    = apaga qualquer mensagem enviada pelo usuário.
  // mutebot = permite conversar normalmente e bloqueia apenas comandos.
  let activeMute = null

  if (isGroup) {
    try {
      const senderNorm = normalizeJid(sender)
      const mute = getActiveMute(from, senderNorm)

      if (mute) {
        const now = Math.floor(Date.now() / 1000)
        const untilTs = Number(mute.until_ts || 0)

        if (untilTs > now) {
          activeMute = mute

          const muteReason = String(
            mute.reason ||
            mute.motivo ||
            mute.reason_text ||
            ''
          ).toLowerCase()

          const isMuteBot = muteReason.includes('mutebot')

          if (!isMuteBot) {
            const deleteKey = {
              remoteJid: from,
              fromMe: false,
              id: info.key.id,
              participant: info.key.participant || sender
            }

            try {
              await botSock.sendMessage(from, { delete: deleteKey })
              CyanLog(`Mensagem de usuário mutado apagada: ${senderNorm} em ${from}`)
            } catch (deleteError) {
              RedLog(`Não foi possível apagar mensagem do usuário mutado ${senderNorm}: ${deleteError.message}`)
            }

            return
          }
        }
      }
    } catch (muteError) {
      RedLog(`Erro ao verificar mute: ${muteError.message}`)
    }
  }

  let senderResolvido = sender

  // No PV não existe metadata de grupo para converter LID -> telefone.
  // Por isso usamos remoteJidAlt diretamente quando disponível.
  if (
    sender?.endsWith('@lid') &&
    senderAlt &&
    !senderAlt.endsWith('@lid')
  ) {
    senderResolvido = senderAlt
  }

  let groupName = '', groupDesc = '', groupMembers = [], groupAdmins = [], isBotGroupAdmins = false
  let isGroupAdmins = false
  let isRealGroupAdmin = false
  let isInternalBotAdmin = false

  if (isGroup) {
    try {
      const groupMetadata = await botSock.groupMetadata(from)
      groupName = groupMetadata.subject || ''
      groupDesc = groupMetadata.desc || ''
      groupMembers = groupMetadata.participants || []
      groupAdmins = getGroupAdmins(groupMembers)

      const botId = botSock.user?.id?.split(':')[0] + '@s.whatsapp.net'
      const botMember = groupMembers.find(m => {
        const mId = m.id?.split('@')[0]
        const botNum = botId.split('@')[0]
        return mId === botNum || m.phoneNumber?.split('@')[0] === botNum
      })
      isBotGroupAdmins = botMember?.admin === 'admin' || botMember?.admin === 'superadmin'

      if (sender.endsWith('@lid')) {
        // participantAlt é a associação oficial LID -> PN fornecida pelo Baileys.
        if (senderAlt && !senderAlt.endsWith('@lid')) {
          senderResolvido = senderAlt
        } else {
          const resolved = getPhoneNumberFromId(sender, groupMembers)
          if (resolved && !resolved.endsWith('@lid')) {
            senderResolvido = resolved
          }
        }
      }

      const senderIds = [sender, senderAlt, senderResolvido].filter(Boolean).map(String)
      isRealGroupAdmin = groupMembers.some(m => {
        const admin = m?.admin === 'admin' || m?.admin === 'superadmin'
        if (!admin) return false
        const ids = [m.id, m.jid, m.lid, m.phoneNumber, m.pn].filter(Boolean).map(String)
        return ids.some(id => senderIds.includes(id))
      })

      // Administrador interno: pode usar plugins da categoria admin sem
      // precisar ocupar o cargo de administrador no WhatsApp.
      isInternalBotAdmin =
        isBotAdmin(from, normalizeJid(sender)) ||
        isBotAdmin(from, normalizeJid(senderResolvido)) ||
        isBotAdmin(from, sender) ||
        isBotAdmin(from, senderResolvido)

      isGroupAdmins =
        isRealGroupAdmin ||
        isInternalBotAdmin ||
        isDono(senderResolvido, groupMembers, info.key) ||
        isDono(sender, groupMembers, info.key)
    } catch {}
  }


  // Moderação automática Sheik Knalha V3: links e fotos comuns são removidos
  // de membros comuns. Administradores ficam preservados.
  if (isGroup) {
    const { contemLink, ehComandoComLink, extrairTextoParaModeracao, classificarMidia } = require('./arquivos/js/moderacao.js')
    const textoModerado = extrairTextoParaModeracao(info.message)
    const comandoComLinkPermitido = ehComandoComLink(textoModerado, config.prefix || '!')
    const temLink = contemLink(textoModerado) && !comandoComLinkPermitido
    const classificacaoMidia = classificarMidia(info.message)
    const autorEhAdmin = (groupMembers || []).some(m => {
      const admin = m?.admin === 'admin' || m?.admin === 'superadmin'
      if (!admin) return false
      const ids = [m.id, m.jid, m.lid, m.phoneNumber, m.pn].filter(Boolean).map(String)
      const idsAutor = [sender, senderAlt, senderResolvido].filter(Boolean).map(String)
      return ids.some(id => idsAutor.includes(id))
    })

    if (!autorEhAdmin && classificacaoMidia.acao === 'bloquear-foto-comum') {
      if (!isBotGroupAdmins) {
        try { require('./database/db.js').logEvent({ level: 'error', event: 'image_blocked_bot_not_admin', chatId: from, userId: sender, message: 'Foto comum detectada, mas o bot não possui permissão para excluir.' }) } catch {}
        return
      }

      try {
        await botSock.sendMessage(from, { delete: {
          remoteJid: from,
          fromMe: false,
          id: info.key.id,
          participant: info.key.participant || sender
        } })
        await botSock.sendMessage(from, { text: 'Fotos comuns não são permitidas neste grupo. Somente imagens em visualização única são permitidas.' }).catch(() => {})
        try { require('./database/db.js').logEvent({ event: 'image_deleted', chatId: from, userId: sender, message: 'Foto comum removida.' }) } catch {}
      } catch (e) {
        RedLog(`Sheik Knalha: falha ao apagar foto comum em ${from}: ${e.message}`)
      }
      return
    }

    if (temLink) {
      if (!autorEhAdmin) {
        if (!isBotGroupAdmins) {
          try { require('./database/db.js').logEvent({ level: 'error', event: 'link_detected_bot_not_admin', chatId: from, userId: sender, message: 'Link detectado, mas o bot não possui permissão de administrador para excluir.' }) } catch {}
          await botSock.sendMessage(from, { text: '🔔 *Sheik Knalha — proteção limitada*\n\nDetectei um link, mas não consigo apagar mensagens porque ainda não sou administradora do grupo. Promova a Sheik Knalha a administradora para ativar a remoção automática.' }).catch(() => {})
          return
        }
        const { logEvent } = require('./database/db.js')
        let removida = false
        try {
          await botSock.sendMessage(from, { delete: {
            remoteJid: from,
            fromMe: false,
            id: info.key.id,
            participant: info.key.participant || sender
          } })
          removida = true
        } catch (e) {
          try { logEvent({ level: 'error', event: 'link_delete_failed', chatId: from, userId: sender, message: e.message }) } catch {}
          RedLog(`Sheik Knalha: falha ao apagar link em ${from}: ${e.message}`)
        }
        if (removida) {
          try { logEvent({ event: 'link_deleted', chatId: from, userId: sender, message: 'Link enviado por membro; mensagem removida e aviso enviado.' }) } catch {}
          await botSock.sendMessage(from, { text: 'Somente administradores podem divulgar links neste grupo. Por favor, respeite as regras da comunidade.' }).catch(e => RedLog(`Sheik Knalha: falha ao enviar aviso: ${e.message}`))
        }
        return
      }
    }
  }

  if (!global.botLigado && !isDono(senderResolvido, groupMembers, info.key) && !isDono(sender, groupMembers, info.key)) return


  const prefix = isGroup ? gerenciadorComandos.getGroupPrefix(from, config.prefix) : config.prefix
  const botNumber = botSock.user?.id?.split(':')[0] + '@s.whatsapp.net'
  const quotedMsg = info.message?.extendedTextMessage?.contextInfo?.quotedMessage
  const isQuotedImage = !!(quotedMsg?.imageMessage || quotedMsg?.viewOnceMessageV2?.message?.imageMessage)
  const isQuotedVideo = !!(quotedMsg?.videoMessage || quotedMsg?.viewOnceMessageV2?.message?.videoMessage)
  const isQuotedAudio = !!(quotedMsg?.audioMessage)
  const isQuotedSticker = !!(quotedMsg?.stickerMessage)
  const isQuotedDocument = !!(quotedMsg?.documentMessage)
  const listReply = info.message?.listResponseMessage?.singleSelectReply || info.message?.listResponseMessage || {}
  const selectedListRowId = listReply.selectedRowId || listReply.rowId || listReply.id || listReply.selectedId || null
  const selectedButtonId = info.message?.buttonsResponseMessage?.selectedButtonId || selectedListRowId || info.message?.templateButtonReplyMessage?.selectedId || null

  if (selectedButtonId && selectedButtonId.startsWith('menu:')) {
    const menuCategory = selectedButtonId.replace(/^menu:/, '')
    const [rawCommand, ...rest] = ['menu', menuCategory]
    const command = rawCommand?.toLowerCase()
    const args = rest
    const q = rest.join(' ')
    const qOriginal = q

    const targetPlugin = gerenciadorComandos.ObterComando(command)
    if (!targetPlugin) return

    try {
      await targetPlugin.execute({
        columbina: botSock,
        sock: botSock,
        from, info, args, q, qOriginal, command, prefix,
        reply: (text) => reply(text, from, info, botSock),
        enviar: (text) => reply(text, from, info, botSock),
        reagir: (emj) => reagir(emj, from, info, botSock),
        buttonId: selectedButtonId,
        isGroup,
        isDono: () => isDono(senderResolvido, groupMembers, info.key) || isDono(sender, groupMembers, info.key),
        isAdm: isGroupAdmins,
        isWhatsAppAdmin: isRealGroupAdmin,
        isInternalBotAdmin,
        isBotAdm: isBotGroupAdmins,
        sender, senderAlt, senderResolvido, pushname,
        groupName, groupDesc, groupMembers, groupAdmins,
        botNumber, donoJid,
        isQuotedSticker, isQuotedImage, isQuotedVideo, isQuotedAudio, isQuotedDocument,
        getFileBuffer, sleep, fetchJson, getRandom,
        getMemberName, getPhoneNumberFromId, convertWhatsAppUser, getname,
        commandManager: gerenciadorComandos,
        config, inputToJid
      })
    } catch (err) {
      RedLog(`Erro no comando ${command}: ${err.message}`)
      await reply(`❌ Erro ao executar o comando: ${err.message}`, from, info, botSock).catch(() => {})
    }
    return
  }

  // Respostas interativas do menu do SHEIK (cat_* / game_*).
  const foiRespostaMenu = await processarRespostaInterativa(info, from, botSock, {
    prefix,
    config,
    gerenciadorComandos
  })
  if (foiRespostaMenu) return

  // Auto-reply e gatilho de IA do SHEIK, preservados como parte da migração.
  if (!isGroup && budy && budy.length >= 2 && !budy.startsWith(prefix)) {
    if (sheikChat && typeof sheikChat.handlePrivateAutoReply === 'function') {
      try {
        const handled = await sheikChat.handlePrivateAutoReply({ budy, from, info, sender, pushname, botSock })
        if (handled) return
      } catch (e) { RedLog('Sheik Chat PV: ' + e.message) }
    }
  }

  if (isGroup && budy && !budy.startsWith(prefix)) {
    if (sheikChat && typeof sheikChat.handleGroupTrigger === 'function') {
      try {
        const handled = await sheikChat.handleGroupTrigger({ budy, from, info, sender, pushname, botSock })
        if (handled) return
      } catch (e) { RedLog('Sheik Chat grupo: ' + e.message) }
    }
  }

  if (!budy.startsWith(config.prefix) && !(isGroup && budy.startsWith(gerenciadorComandos.getGroupPrefix(from, config.prefix)))) return

  const [rawCommand, ...rest] = budy.slice(prefix.length).trim().split(/\s+/)
  let command = rawCommand?.toLowerCase()
  let args = rest
  let q = rest.join(' ')
  let qOriginal = q

  if (!command) return

  // MUTEBOT: o usuário pode conversar normalmente, mas não pode executar comandos.
  if (activeMute) {
    const muteReason = String(
      activeMute.reason ||
      activeMute.motivo ||
      activeMute.reason_text ||
      ''
    ).toLowerCase()

    if (muteReason.includes('mutebot')) {
      await botSock.sendMessage(from, {
        react: { text: '🤐', key: info.key }
      }).catch(() => {})

      CyanLog(`Comando bloqueado pelo mutebot: ${normalizeJid(sender)} em ${from}`)
      return
    }
  }



  const targetPlugin = gerenciadorComandos.ObterComando(command)

  if (!targetPlugin) {
    try {
      if (fs.existsSync('./arquivos/audio/cmdinexistente.mp3')) {
        const audioBuffer = fs.readFileSync('./arquivos/audio/cmdinexistente.mp3')
        await botSock.sendMessage(from, { audio: audioBuffer, mimetype: 'audio/mpeg' }, { quoted: info })
      }
    } catch {}
    return
  }

  const isPremiumCmd = targetPlugin.isPremium || targetPlugin.premium || gerenciadorComandos.isPremiumCmd(command)
  if (isPremiumCmd && !gerenciadorComandos.isPremium(senderResolvido, donoJid)) {
    return reply('💎 Este comando é apenas para usuários premium!', from, info, botSock)
  }

  if (targetPlugin.needBotAdmin && !isBotGroupAdmins) {
    return reply('🔴 Preciso ser administrador do grupo para executar este comando!', from, info, botSock)
  }

  try {
    await targetPlugin.execute({
      columbina: botSock,
      sock: botSock,
      from, info, args, q, qOriginal, command, prefix,
      cmdUsed: command,
      reply: (text) => reply(text, from, info, botSock),
      enviar: (text) => reply(text, from, info, botSock),
      reagir: (emj) => reagir(emj, from, info, botSock),
      buttonId: selectedButtonId,
      mencionarIMG: (teks, Url) => mencionarIMG(teks, Url, info, from, botSock),
      AudioMisheru: (source) => AudioMisheru(source, info, from, botSock),
      isGroup,
      isDono: () => isDono(senderResolvido, groupMembers, info.key) || isDono(sender, groupMembers, info.key),
      isAdm: isGroupAdmins,
      isWhatsAppAdmin: isRealGroupAdmin,
      isInternalBotAdmin,
      isBotAdm: isBotGroupAdmins,
      sender, senderAlt, senderResolvido, pushname,
      groupName, groupDesc, groupMembers, groupAdmins,
      botNumber, donoJid,
      isQuotedSticker, isQuotedImage, isQuotedVideo, isQuotedAudio, isQuotedDocument,
      getFileBuffer, sleep, fetchJson, getRandom,
      getMemberName, getPhoneNumberFromId, convertWhatsAppUser, getname,
      commandManager: gerenciadorComandos,
      config, inputToJid
    })
  } catch (err) {
    RedLog(`Erro no comando ${command}: ${err.message}`)
    await reply(`❌ Erro ao executar o comando: ${err.message}`, from, info, botSock).catch(() => {})
  }
}

// O processador é chamado pelo mesmo listener que registra [PV]/[GRUPO]
// em conexao.js. Isso impede que a telemetria funcione enquanto os comandos
// ficam presos em um segundo listener após uma conexão ou reconexão.
async function encaminharComando(upsert, botSock) {
  try {
    await processMessage(upsert, botSock)
  } catch (err) {
    RedLog(`Erro ao processar mensagem: ${err.stack || err.message}`)
  }
}

// ===================== INÍCIO =====================
// onSocketReady é passado como callback para conexao.js.
// É chamado toda vez que um socket abre (1ª conexão e reconexões),
// sem nenhum require circular entre index.js e conexao.js.
async function main() {
  const { printBanner, chooseConnectionMode } = require('./lib/terminal-ui.js')
  printBanner()
  const connectionMode = await chooseConnectionMode()
  CyanLog(`Modo selecionado: ${connectionMode === 'code' ? 'Código de Pareamento' : 'QR Code'}`)
  gerenciadorComandos = new GerenciadorDeCmds()
  gerenciadorComandos.carregarPlugins()
  const onSocketReady = (newSock) => {
    sock = newSock
    if (donoLidJid) CyanLog(`✅ Dono LID: ${donoLidJid}`)
    CyanLog('Processador de comandos conectado ao listener principal.')
  }

  await startConnection(gerenciadorComandos, config, onSocketReady, encaminharComando, connectionMode)
}

main().catch(e => {
  RedLog('Erro fatal em main(): ' + e.message)
  process.exit(1)
})
