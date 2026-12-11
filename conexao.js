'use strict'
// ─────────────────────────────────────────────────────────────────────────────
// conexao.js — SHEIK KNALHA
// @systemzero/baileys é ESM puro: carregado via await import() para manter o resto
// do projeto em CommonJS.
// ─────────────────────────────────────────────────────────────────────────────

const qrcode = require('qrcode-terminal')
const NodeCache = require('node-cache')
const pino = require('pino')
const fs = require('fs')
const path = require('path')
const {
  BannerLog,
  CyanLog, GreenLog, RedLog, YellowLog,
  MsgLog
} = require('./arquivos/js/logger.js')

const msgRetryCounterCache = new NodeCache()
const groupCache = new NodeCache({ stdTTL: 300, useClones: false })
const contactNameCache = new Map()
const AUTH_DIR = './database/BOT-QR'

function nomeContatoValido(valor) {
  if (typeof valor !== 'string') return ''
  const nome = valor.trim()
  if (!nome || /^(sem nome|desconhecido|null|undefined)$/i.test(nome)) return ''
  if (/@(?:lid|s\.whatsapp\.net)$/i.test(nome)) return ''
  if (/^\+?\d{6,}$/.test(nome.replace(/[\s()-]/g, ''))) return ''
  return nome
}

function idsDoContato(contato) {
  if (typeof contato === 'string') return contato.includes('@') ? [contato] : []
  if (!contato || typeof contato !== 'object') return []

  return [...new Set([
    contato.phoneNumber,
    contato.jid,
    contato.id,
    contato.lid
  ].filter(id => typeof id === 'string' && id.includes('@')))]
}

function salvarNomeContato(contato, nomeExtra = '') {
  const nome = nomeContatoValido(
    nomeExtra || contato?.notify || contato?.name || contato?.pushName
      || contato?.verifiedName || contato?.businessName || contato?.username
  )
  if (!nome) return

  for (const id of idsDoContato(contato)) contactNameCache.set(id, nome)
}

function relacionarNomeAosIdsDoGrupo(groupMeta, remetente, pushName) {
  const nome = nomeContatoValido(pushName)
  if (!nome || !groupMeta?.participants?.length) return

  const membro = groupMeta.participants.find(participante =>
    idsDoContato(participante).includes(remetente)
  )

  if (membro) salvarNomeContato(membro, nome)
}

// ── Identifica apenas o tipo da mensagem; nunca registra o conteúdo.
function extrairTipoMensagem(msg) {
  const message = msg?.message || {}
  const keys = Object.keys(message)
  const tipo = keys[0] || ''
  const labels = {
    conversation: 'Texto', extendedTextMessage: 'Texto', imageMessage: 'Imagem',
    videoMessage: 'Vídeo', audioMessage: 'Áudio', stickerMessage: 'Figurinha',
    documentMessage: 'Documento', locationMessage: 'Localização',
    contactMessage: 'Contato', reactionMessage: 'Reação',
    pollCreationMessage: 'Enquete', buttonsResponseMessage: 'Resposta de botão',
    listResponseMessage: 'Resposta de lista', viewOnceMessageV2: 'Visualização única'
  }
  return labels[tipo] || (tipo ? tipo.replace(/Message$/,'') : 'Desconhecida')
}

// ── Faz backup da pasta de sessão sem apagar ──────────────────────────────────
function backupSessao() {
  try {
    if (!fs.existsSync(AUTH_DIR)) return
    const destino = `${AUTH_DIR}_backup_${Date.now()}`
    fs.renameSync(AUTH_DIR, destino)
    YellowLog(`Sessão movida para backup: ${destino}`)
    YellowLog('Delete a pasta de backup e reinicie para gerar novo QR.')
  } catch (e) {
    RedLog('Erro ao fazer backup da sessão: ' + e.message)
  }
}

// ── Delay prometificado ───────────────────────────────────────────────────────
const delay = ms => new Promise(r => setTimeout(r, ms))

// ─────────────────────────────────────────────────────────────────────────────
// startConnection
//   gerenciadorComandos — instância de GerenciadorDeCmds
//   config              — objeto do database/config.json
//   onSocketReady       — callback(sock) chamado toda vez que um socket abre
//                         (1ª conexão e reconexões). index.js usa isso para
//                         registrar listeners de comandos no socket correto,
//                         sem circular require.
//   onMessage           — processador central de mensagens do index.js.
//                         É chamado pelo mesmo listener que registra os logs.
// ─────────────────────────────────────────────────────────────────────────────
async function startConnection(gerenciadorComandos, config, onSocketReady, onMessage, connectionMode = 'qr') {
  // ── Garante diretórios ────────────────────────────────────────────────────
  for (const d of [
    './temp', './database/users', './arquivos/json', AUTH_DIR,
    ...['admin','dono','cmds-aleatorios','resenha','downloads','efeitos',
        'midias','inteligencia-ia','rpg','games','premium','menu'].map(c => `./plugins/${c}`)
  ]) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true })
  }

  // ── Import dinâmico do Baileys (ESM) ─────────────────────────────────────
  let baileys
  try {
    baileys = await import('@systemzero/baileys')
  } catch (e) {
    RedLog('FATAL: Falha ao carregar @systemzero/baileys — ' + e.message)
    RedLog('A biblioteca Baileys local não foi instalada. Execute: npm install')
    process.exit(1)
  }

  const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    getBestWaVersion,
    makeCacheableSignalKeyStore,
    Browsers
  } = baileys

  const usePairingCode = connectionMode === 'code' || process.argv.includes('--code') || process.argv.includes('cod')

  const question = text => new Promise(resolve => {
    const readline = require('readline')
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    rl.question(text, ans => { rl.close(); resolve(ans) })
  })

  // ── Estado de reconexão ───────────────────────────────────────────────────
  let tentativas = 0
  const MAX_TENTATIVAS = 10
  let reconnectTimer = null
  let activeSock = null

  // ─────────────────────────────────────────────────────────────────────────
  // criarSocket — cria (ou recria) o socket Baileys.
  // Chamado na primeira conexão e a cada reconexão.
  // ─────────────────────────────────────────────────────────────────────────
  async function criarSocket() {
    // Limpa socket anterior
    if (activeSock) {
      try { activeSock.ev.removeAllListeners() } catch {}
      try { activeSock.ws?.close() } catch {}
      activeSock = null
    }

    // Carrega credenciais
    let state, saveCreds
    try {
      ;({ state, saveCreds } = await useMultiFileAuthState(AUTH_DIR))
    } catch (e) {
      RedLog('Erro ao carregar credenciais: ' + e.message)
      agendarReconexao()
      return
    }

    // Obtém a versão REAL do WhatsApp Web diretamente do service worker.
    // fetchLatestBaileysVersion lê um arquivo do repositório do Baileys que
    // pode ficar desatualizado mesmo quando retorna isLatest: true.
    let versionData = null
    try {
      versionData = await getBestWaVersion()
      if (versionData?.version) CyanLog(`Versão WA Web: ${versionData.version.join('.')} (fonte: ${versionData.source || 'Baileys'})`)
    } catch (error) {
      YellowLog(`Não foi possível consultar a versão WA Web; o Baileys usará sua versão padrão: ${error.message}`)
    }

    const logger = pino({ level: 'silent' })

    const socketOptions = {
      ...(versionData?.version ? { version: versionData.version } : {}),
      logger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger)
      },
      printQRInTerminal: false,              // QR impresso manualmente abaixo
      browser: Browsers.ubuntu('Chrome'),    // cliente web comum; evita WIN32
      msgRetryCounterCache,
      connectTimeoutMs: 60_000,
      defaultQueryTimeoutMs: 0,
      keepAliveIntervalMs: 10_000,
      emitOwnEvents: true,
      generateHighQualityLinkPreview: true,
      markOnlineOnConnect: true,
      syncFullHistory: false,
      cachedGroupMetadata: async jid => groupCache.get(jid),
      getMessage: async () => undefined
    }
    const sock = makeWASocket(socketOptions)

    // Cache de nomes usado pelos plugins para resolver LID → contato.
    sock.sheikContactNames = contactNameCache

    activeSock = sock

    // ── Código de pareamento (modo --code) ──────────────────────────────────
    if (usePairingCode && !state.creds.registered) {
      let phoneNumber = await question('Digite o número do WhatsApp (ex: 5511988887777): ')
      phoneNumber = phoneNumber.replace(/\D/g, '')
      if (!phoneNumber || phoneNumber.length < 12) {
        RedLog('Número inválido. Formato esperado: 5511988887777')
        process.exit(1)
      }
      await delay(3000)
      try {
        const code = await sock.requestPairingCode(phoneNumber)
        const fmt = code?.match(/.{1,4}/g)?.join('-') || code
        console.log('\n╔══════════════════════════════╗')
        console.log(`║  CÓDIGO DE PAREAMENTO: ${fmt}  ║`)
        console.log('╚══════════════════════════════╝')
        console.log('\nWhatsApp > Aparelhos conectados > Conectar com número\n')
      } catch (e) {
        RedLog('Erro ao gerar código de pareamento: ' + e.message)
      }
    }

    // ── Persistência de credenciais ─────────────────────────────────────────
    sock.ev.on('creds.update', saveCreds)

    // ── Contatos e nomes públicos/salvos ────────────────────────────────────
    sock.ev.on('contacts.upsert', contacts => {
      for (const contato of contacts || []) salvarNomeContato(contato)
    })

    sock.ev.on('contacts.update', contacts => {
      for (const contato of contacts || []) salvarNomeContato(contato)
    })

    sock.ev.on('messaging-history.set', ({ contacts = [] } = {}) => {
      for (const contato of contacts) salvarNomeContato(contato)
    })

    // ── Cache de metadados de grupo ─────────────────────────────────────────
    sock.ev.on('groups.update', async updates => {
      for (const u of updates) {
        if (!u.id) continue
        try {
          groupCache.set(u.id, await sock.groupMetadata(u.id))
        } catch {}
      }
    })

    // ── Log de mensagens recebidas (diagnóstico) ────────────────────────────
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return
      for (const msg of messages) {
        if (msg.key.fromMe) continue
        const jid = msg.key.remoteJid || ''
        if (!jid || jid === 'status@broadcast') continue

        try {
          const isGrupo   = jid.endsWith('@g.us')
          const remetente = msg.key.participant || jid
          const jidTelefone = isGrupo
            ? (msg.key.participantAlt || msg.key.remoteJidAlt || '')
            : (msg.key.remoteJidAlt || msg.key.participantAlt || '')
          const temTelefone = jidTelefone.endsWith('@s.whatsapp.net')
          const identidadeTelefone = temTelefone ? jidTelefone : remetente
          const idLimpo = identidadeTelefone.split('@')[0].split(':')[0].replace(/\D/g, '')
          const numero = temTelefone ? idLimpo : (remetente.endsWith('@lid') ? `LID ${idLimpo}` : idLimpo)
          const pushName = msg.pushName || contactNameCache.get(remetente) || contactNameCache.get(identidadeTelefone) || 'Sem nome'
          const tipoMensagem = extrairTipoMensagem(msg)

          salvarNomeContato({ id: remetente, phoneNumber: temTelefone ? identidadeTelefone : '' }, pushName)

          if (isGrupo) {
            let metaGrupo = groupCache.get(jid)
            let nomeGrupo = metaGrupo?.subject || jid.split('@')[0]
            if (!metaGrupo) {
              try {
                metaGrupo = await sock.groupMetadata(jid)
                groupCache.set(jid, metaGrupo)
                nomeGrupo = metaGrupo.subject
              } catch {}
            }
            relacionarNomeAosIdsDoGrupo(metaGrupo, remetente, pushName)
            MsgLog({ tipo: 'GRUPO', grupo: nomeGrupo, grupoId: jid, remetente: pushName, numero, tipoMensagem })
          } else {
            MsgLog({ tipo: 'PV', grupo: '', remetente: pushName, numero, tipoMensagem })
          }
        } catch {}

        // Encaminha todas as mensagens aos plugins com evento onMessage.
        // Usado por jogos/respostas rápidas, como o Akinator sem prefixo.
        if (typeof gerenciadorComandos?.ExecutarEvento === 'function') {
          try {
            await gerenciadorComandos.ExecutarEvento('onMessage', {
              sock,
              columbina: sock,
              msg,
              message: msg,
              type,
              config
            })
          } catch (e) {
            RedLog(`Erro ao encaminhar mensagem aos plugins: ${e.stack || e.message}`)
          }
        }

        // Usa o mesmo evento confirmado pela telemetria para executar comandos.
        // Cada mensagem do lote é encaminhada separadamente para não ignorar
        // comandos quando o Baileys agrupar mais de uma mensagem no upsert.
        if (typeof onMessage === 'function') {
          try {
            await onMessage({ messages: [msg], type }, sock)
          } catch (e) {
            RedLog(`Erro no processador de comandos: ${e.stack || e.message}`)
          }
        }
      }
    })

    // ── Encaminha eventos de participantes aos plugins ─────────────────────
    // A implementação de boas-vindas fica em plugins/admin/bemvindo.js.
    // O despachante consulta a lista atual do gerenciador, então o hot reload
    // troca o plugin sem registrar listeners duplicados no socket.
    sock.ev.on('group-participants.update', async update => {
      if (typeof gerenciadorComandos?.ExecutarEvento !== 'function') return

      try {
        await gerenciadorComandos.ExecutarEvento('onGroupParticipantsUpdate', {
          sock,
          columbina: sock,
          update,
          config
        })
      } catch (e) {
        RedLog(`Erro ao encaminhar evento de participantes: ${e.stack || e.message}`)
      }
    })

    // ── Evento principal: connection.update ─────────────────────────────────
    sock.ev.on('connection.update', async update => {
      const { connection, lastDisconnect, qr } = update

      // QR Code — somente no modo padrão (não --code)
      if (qr && !usePairingCode) {
        CyanLog('QR Code gerado — escaneie com o WhatsApp:')
        qrcode.generate(qr, { small: true })
      }

      // ── Conectado ─────────────────────────────────────────────────────────
      if (connection === 'open') {
        tentativas = 0
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null }

        BannerLog()
        GreenLog(`✅ Bot conectado como: ${sock.user?.id?.split(':')[0]}`)

        // Arquivos JSON necessários
        for (const [f, v] of [
          ['./arquivos/json/welkon.json', '{}'],
          ['./arquivos/json/legendas.json', '{}']
        ]) {
          if (!fs.existsSync(f)) fs.writeFileSync(f, v)
        }

        // Notifica index.js com o socket pronto
        if (typeof onSocketReady === 'function') onSocketReady(sock)

      }

      // ── Conexão fechada ───────────────────────────────────────────────────
      if (connection === 'close') {
        const err        = lastDisconnect?.error
        const statusCode = err?.output?.statusCode ?? err?.output?.payload?.statusCode ?? -1
        const reasonName = Object.entries(DisconnectReason).find(([, v]) => v === statusCode)?.[0] ?? 'desconhecido'
        const errMsg     = err?.message ?? 'sem mensagem'
        const errReason  = err?.data?.reason ?? err?.data?.attrs?.reason ?? ''
        const errLocation = err?.data?.location ?? err?.data?.attrs?.location ?? ''
        const temCredencial = fs.existsSync(path.join(AUTH_DIR, 'creds.json'))

        tentativas++
        const delaySeg = Math.min(3 * Math.pow(2, tentativas - 1), 60)

        RedLog('──────────────────────────────────────────')
        RedLog(`Conexão fechada`)
        RedLog(`  connection  : ${connection}`)
        RedLog(`  código      : ${statusCode}`)
        RedLog(`  razão       : ${reasonName}`)
        RedLog(`  mensagem    : ${errMsg}`)
        if (errReason)   RedLog(`  error.reason  : ${errReason}`)
        if (errLocation) RedLog(`  error.location: ${errLocation}`)
        RedLog(`  tentativa   : ${tentativas}`)
        RedLog(`  credencial  : ${temCredencial ? 'sim' : 'não'}`)
        RedLog('──────────────────────────────────────────')

        // ── loggedOut: sessão revogada — backup e saída ─────────────────────
        if (statusCode === DisconnectReason.loggedOut) {
          RedLog('Sessão revogada (loggedOut 401). Fazendo backup das credenciais...')
          backupSessao()
          RedLog('Reiniciando para gerar novo QR...')
          process.exit(0)
        }

        // ── connectionReplaced: outra instância ativa ───────────────────────
        if (statusCode === DisconnectReason.connectionReplaced) {
          RedLog('⚠️  Outra instância do bot está conectada (connectionReplaced 440).')
          RedLog('Feche as outras instâncias e reinicie este processo.')
          // Não reconecta — seria conflito imediato
          return
        }

        // ── Limite de tentativas ────────────────────────────────────────────
        if (tentativas > MAX_TENTATIVAS) {
          RedLog(`Máximo de ${MAX_TENTATIVAS} tentativas atingido. Reinicie o bot manualmente.`)
          return
        }

        // ── Todos os outros erros: backoff exponencial ──────────────────────
        // 405: versão do cliente rejeitada — NÃO apaga sessão, só reconecta
        // 403: banido/proibido — NÃO apaga sessão automaticamente
        // restartRequired (515): reconecta com credenciais salvas
        // connectionLost, timedOut, etc.: backoff normal
        CyanLog(`Reconectando em ${delaySeg}s (tentativa ${tentativas}/${MAX_TENTATIVAS})...`)
        if (reconnectTimer) clearTimeout(reconnectTimer)
        reconnectTimer = setTimeout(() => criarSocket(), delaySeg * 1000)
      }
    })
  }

  // Função auxiliar para agendar reconexão fora do handler
  function agendarReconexao() {
    tentativas++
    if (tentativas > MAX_TENTATIVAS) {
      RedLog(`Máximo de ${MAX_TENTATIVAS} tentativas atingido. Reinicie o bot manualmente.`)
      return
    }
    const delaySeg = Math.min(3 * Math.pow(2, tentativas - 1), 60)
    CyanLog(`Reagendando conexão em ${delaySeg}s...`)
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(() => criarSocket(), delaySeg * 1000)
  }

  // Inicia a primeira conexão
  await criarSocket()
}

module.exports = startConnection
