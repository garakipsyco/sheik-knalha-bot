'use strict'

const fs = require('fs')
const path = require('path')
const {
  encontrarMembro,
  jidsDoParticipante,
  melhorJid,
  numeroDoJid,
  resolverNomeParticipante
} = require('../_utils/participantes.js')

const API_URL = 'https://zone.api.br/canvas/bemvindo2'
const TITULO = 'B E M - V I N D O'
// As duas URLs abaixo foram validadas diretamente na API bemvindo2.
// A segunda evita que uma falha temporaria do primeiro provedor impeça o video.
const IMAGEM_PADRAO = 'https://picsum.photos/seed/sheik-bemvindo/800/600.jpg'
const IMAGEM_PADRAO_RESERVA = 'https://raw.githubusercontent.com/github/explore/main/topics/whatsapp/whatsapp.png'
const WELKON_FILE = path.resolve(__dirname, '../../arquivos/json/welkon.json')
const ultimosErros = new Map()

let RedLog = mensagem => console.error(mensagem)
let ParticipanteLog = () => {}

try {
  ;({ RedLog, ParticipanteLog } = require('../../arquivos/js/logger.js'))
} catch {}

const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))

function numeroConfig(config, campo, padrao, minimo, maximo) {
  const valor = Number(config?.[campo])
  if (!Number.isFinite(valor)) return padrao
  return Math.min(maximo, Math.max(minimo, Math.trunc(valor)))
}

function registrarErro(grupoId, tentativa, erro) {
  const mensagem = erro?.message || String(erro)
  ultimosErros.set(grupoId, {
    tentativa,
    mensagem,
    horario: new Date().toISOString()
  })
  RedLog(`[bemvindo] Grupo ${grupoId} — tentativa ${tentativa}: ${erro?.stack || mensagem}`)
}

function lerConfiguracao() {
  try {
    if (!fs.existsSync(WELKON_FILE)) return {}
    return JSON.parse(fs.readFileSync(WELKON_FILE, 'utf8'))
  } catch (e) {
    RedLog(`[bemvindo] Erro ao ler welkon.json: ${e.message}`)
    return {}
  }
}

function salvarConfiguracao(dados) {
  fs.mkdirSync(path.dirname(WELKON_FILE), { recursive: true })
  fs.writeFileSync(WELKON_FILE, JSON.stringify(dados, null, 2))
}

async function gerarVideo(payload) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 60_000)

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    })

    const data = await response.json().catch(() => null)

    if (!response.ok || !data?.status || !data?.video) {
      const detalhe = data?.error || data?.msg
      throw new Error(`API HTTP ${response.status}${detalhe ? `: ${detalhe}` : ''}`)
    }

    return data.video
  } finally {
    clearTimeout(timeout)
  }
}

function adicionarImagem(lista, fonte, url) {
  const limpa = typeof url === 'string' ? url.trim() : ''
  if (!limpa || lista.some(item => item.url === limpa)) return
  lista.push({ fonte, url: limpa })
}

async function gerarComImagensAlternativas(payload, imagens) {
  const falhas = []

  for (const imagem of imagens) {
    try {
      const videoUrl = await gerarVideo({ ...payload, image: imagem.url })
      return videoUrl
    } catch (e) {
      const mensagem = e?.message || String(e)
      falhas.push(`${imagem.fonte}: ${mensagem}`)
      RedLog(`[bemvindo] ${imagem.fonte} recusada (${mensagem}); tentando a proxima imagem.`)
    }
  }

  throw new Error(`todas as imagens falharam — ${falhas.join(' | ')}`)
}

async function enviarVideo({ sock, grupoId, participante, groupMeta, config, quoted }) {
  const membro = encontrarMembro(participante, groupMeta?.participants)
  const jid = melhorJid(membro, jidsDoParticipante(participante)[0])
  if (!jid) throw new Error('Participante sem JID válido')

  const numero = numeroDoJid(jid)
  const nome = await resolverNomeParticipante({
    sock,
    participante,
    membro,
    jid,
    membros: groupMeta?.participants
  })
  const total = String(groupMeta?.participants?.length || 1).padStart(2, '0')

  const imagens = []

  try {
    adicionarImagem(imagens, 'foto do participante', await sock.profilePictureUrl(jid, 'image'))
  } catch {}

  adicionarImagem(imagens, 'IMG_BEMVINDO do config', config?.IMG_BEMVINDO)
  adicionarImagem(imagens, 'imagem publica principal', IMAGEM_PADRAO)
  adicionarImagem(imagens, 'imagem publica reserva', IMAGEM_PADRAO_RESERVA)

  const payload = {
    nome: String(nome).slice(0, 50),
    num: total,
    titulo: TITULO
  }

  // A API pode devolver HTTP 500 para fotos privadas/expiradas do WhatsApp ou
  // para uma IMG_BEMVINDO antiga. Nunca deixa essas URLs bloquearem o video:
  // tenta cada fonte e termina com duas imagens publicas previamente validadas.
  const videoUrl = await gerarComImagensAlternativas(payload, imagens)
  const caption = `🎉 Bem-vindo(a) ao grupo, @${numero}!`
  const message = {
    caption,
    mentions: [jid],
    mimetype: 'video/mp4',
    gifPlayback: true
  }

  try {
    const videoRes = await fetch(videoUrl)
    if (!videoRes.ok) throw new Error(`download HTTP ${videoRes.status}`)

    const videoBuffer = Buffer.from(await videoRes.arrayBuffer())
    await sock.sendMessage(grupoId, { ...message, video: videoBuffer }, quoted ? { quoted } : undefined)
  } catch (downloadError) {
    RedLog(`[bemvindo] Download do vídeo falhou (${downloadError.message}); tentando URL direta.`)
    await sock.sendMessage(grupoId, { ...message, video: { url: videoUrl } }, quoted ? { quoted } : undefined)
  }
}

module.exports = {
  name: 'bemvindo',
  description: 'Ativa, desativa ou testa as boas-vindas em vídeo',
  category: 'admin',
  aliases: ['welcome', 'bv'],

  async execute({ sock, columbina, from, info, args, prefix = '!', reply, reagir, isGroup, isAdm, isDono, sender, config }) {
    const bot = sock || columbina

    if (!isGroup) return reply('❌ Este comando funciona apenas em grupos.')
    if (!isAdm && !isDono?.()) return reply('❌ Apenas administradores podem configurar as boas-vindas.')

    const acao = String(args[0] || 'status').toLowerCase()
    const configuracao = lerConfiguracao()
    const ativo = configuracao[from]?.ativo !== false

    if (['on', 'ativar', '1'].includes(acao)) {
      configuracao[from] = { ...(configuracao[from] || {}), ativo: true }
      salvarConfiguracao(configuracao)
      await reagir('✅')
      return reply('✅ Boas-vindas em vídeo *ativadas* neste grupo.')
    }

    if (['off', 'desativar', '0'].includes(acao)) {
      configuracao[from] = { ...(configuracao[from] || {}), ativo: false }
      salvarConfiguracao(configuracao)
      await reagir('✅')
      return reply('✅ Boas-vindas em vídeo *desativadas* neste grupo.')
    }

    if (['teste', 'testar', 'test'].includes(acao)) {
      await reagir('⏳')
      try {
        const groupMeta = await bot.groupMetadata(from)
        await enviarVideo({
          sock: bot,
          grupoId: from,
          participante: sender,
          groupMeta,
          config,
          quoted: info
        })
        return reagir('✅')
      } catch (e) {
        RedLog(`[bemvindo] Falha no teste: ${e.stack || e.message}`)
        await reagir('❌')
        return reply(`❌ Não foi possível gerar o vídeo: ${e.message}`)
      }
    }

    if (['debug', 'diagnostico', 'erro'].includes(acao)) {
      const diagnostico = ultimosErros.get(from)
      if (!diagnostico) return reply('✅ Nenhum erro automático de boas-vindas foi registrado neste grupo.')

      return reply([
        `╔━◈『 *DEBUG BEM-VINDO* 』◈`,
        `┃`,
        `┃ 𝄞 Tentativa: ${diagnostico.tentativa}`,
        `┃ 𝄞 Horário: ${diagnostico.horario}`,
        `┃ 𝄞 Erro: ${diagnostico.mensagem}`,
        `┗━◈`
      ].join('\n'))
    }

    if (!['status', 'ajuda', 'help'].includes(acao)) {
      return reply(`❌ Use: *${prefix}bemvindo on*, *${prefix}bemvindo off*, *${prefix}bemvindo status*, *${prefix}bemvindo teste* ou *${prefix}bemvindo debug*.`)
    }

    return reply([
      `╔━◈『 *BOAS-VINDAS EM VÍDEO* 』◈`,
      `┃`,
      `┃ 𝄞 Status: ${ativo ? '✅ Ativado' : '❌ Desativado'}`,
      `┃ 𝄞 ${prefix}bemvindo on`,
      `┃ 𝄞 ${prefix}bemvindo off`,
      `┃ 𝄞 ${prefix}bemvindo teste`,
      `┃ 𝄞 ${prefix}bemvindo debug`,
      `┗━◈`
    ].join('\n'))
  },

  async onGroupParticipantsUpdate({ sock, columbina, update, config }) {
    const bot = sock || columbina
    const { id, participants = [], action } = update || {}
    if (!bot || !id || !Array.isArray(participants)) return

    // O WhatsApp pode disparar o evento antes de atualizar a lista do grupo e
    // as chaves de envio de mídia. Texto costuma funcionar nesse instante,
    // enquanto vídeo falha. Aguarda a sincronização antes de consultar o grupo.
    if (action === 'add') {
      const atrasoInicial = numeroConfig(config, 'BEMVINDO_DELAY_MS', 5000, 0, 15000)
      if (atrasoInicial > 0) await esperar(atrasoInicial)
    }

    let groupMeta
    try {
      groupMeta = await bot.groupMetadata(id)
    } catch (e) {
      RedLog(`[bemvindo] Não foi possível obter o grupo ${id}: ${e.message}`)
      return
    }

    const nomeGrupo = groupMeta?.subject || id.split('@')[0]

    for (const participante of participants) {
      const membro = encontrarMembro(participante, groupMeta?.participants)
      const jid = melhorJid(membro, jidsDoParticipante(participante)[0])
      const numero = numeroDoJid(jid)
      if (numero) ParticipanteLog({ acao: action, numero, grupo: nomeGrupo })
    }

    if (action !== 'add') return

    const configuracao = lerConfiguracao()
    if (configuracao[id]?.ativo === false) return

    const maxTentativas = numeroConfig(config, 'BEMVINDO_TENTATIVAS', 3, 1, 5)
    const atrasoRetry = numeroConfig(config, 'BEMVINDO_RETRY_MS', 3500, 0, 15000)

    for (const participante of participants) {
      let enviado = false
      let ultimoErro = null

      for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
        try {
          // Atualiza metadados entre tentativas para pegar PN, nome e novas
          // chaves do participante que acabou de entrar.
          if (tentativa > 1) groupMeta = await bot.groupMetadata(id)
          await enviarVideo({ sock: bot, grupoId: id, participante, groupMeta, config })
          enviado = true
          ultimosErros.delete(id)
          break
        } catch (e) {
          ultimoErro = e
          registrarErro(id, tentativa, e)
          if (tentativa < maxTentativas && atrasoRetry > 0) await esperar(atrasoRetry)
        }
      }

      if (!enviado) {
        const membro = encontrarMembro(participante, groupMeta?.participants)
        const jid = melhorJid(membro, jidsDoParticipante(participante)[0])
        const numero = numeroDoJid(jid)
        if (!jid || !numero) continue

        RedLog(`[bemvindo] Vídeo esgotou ${maxTentativas} tentativa(s): ${ultimoErro?.message || 'erro desconhecido'}`)
        await bot.sendMessage(id, {
          text: `🎉 Bem-vindo(a) ao grupo, @${numero}!`,
          mentions: [jid]
        }).catch(erroTexto => registrarErro(id, 'fallback-texto', erroTexto))
      }
    }
  }
}
