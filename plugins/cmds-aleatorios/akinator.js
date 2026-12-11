const fs   = require('fs')
const path = require('path')

const ZONE_API_KEY   = 'garakigg'
const SESSIONS_FILE  = './arquivos/json/akinator_sessions.json'

// ── Persistência de sessões ────────────────────────────────────────────────────
function carregarSessoes() {
  try {
    if (fs.existsSync(SESSIONS_FILE)) return JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'))
  } catch {}
  return {}
}

function salvarSessoes(sessoes) {
  try { fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessoes, null, 2)) } catch {}
}

// Gera um ID numérico único por JID (usado como session id na API)
function gerarId(jid) {
  let hash = 0
  for (const ch of jid) hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0
  return String(Math.abs(hash) % 900000 + 100000) // 6 dígitos
}

// ── Chamada à API ──────────────────────────────────────────────────────────────
async function chamarApi(params) {
  const qs = new URLSearchParams({ ...params, apikey: ZONE_API_KEY }).toString()
  const res = await fetch(`https://zone.api.br/api/akinator?${qs}`)
  return res.json()
}

// ── Formata resposta da pergunta ───────────────────────────────────────────────
function formatarPergunta(data, sessaoId) {
  const prog = parseFloat(data.progresso || 0).toFixed(0)
  return [
    `╔━◈『 *AKINATOR* 』◈`,
    `┃`,
    `┃ 𝄞 *Pergunta ${(data.passo ?? 0) + 1}* — ${prog}% certeza`,
    `┃`,
    `┃ ❓ ${data.pergunta}`,
    `┃`,
    `┃ 𝄞 Responda com:`,
    `┃ 𝄞 *s*    → Sim`,
    `┃ 𝄞 *n*    → Não`,
    `┃ 𝄞 *nsei* → Não sei`,
    `┃ 𝄞 *t*    → Talvez`,
    `┃ 𝄞 *tn*   → Talvez não`,
    `┃`,
    `┃ 💬 _Você também pode responder esta mensagem_`,
    `┃ _somente com s, n, nsei, t ou tn._`,
    `┃`,
    `┃ 𝄞 _!akinator voltar_ para voltar`,
    `┃ 𝄞 _!akinator parar_ para encerrar`,
    `┗━◈`,
  ].join('\n')
}

// ── Formata palpite ────────────────────────────────────────────────────────────
function formatarPalpite(data) {
  const linhas = [
    `╔━◈『 *AKINATOR* 』◈`,
    `┃`,
    `┃ 🔮 *Eu acho que pensei em...*`,
    `┃`,
  ]
  if (data.nome)       linhas.push(`┃ 𝄞 *Nome     »* ${data.nome}`)
  if (data.descricao)  linhas.push(`┃ 𝄞 *Desc.    »* ${data.descricao}`)
  if (data.ranking)    linhas.push(`┃ 𝄞 *Ranking  »* #${data.ranking}`)
  if (data.nsub)       linhas.push(`┃ 𝄞 *Votos    »* ${data.nsub}`)
  linhas.push(`┃`)
  linhas.push(`┃ 𝄞 Acertei? Responda:`)
  linhas.push(`┃ 𝄞 *s* → Sim, acertou!   *n* → Não, errou`)
  linhas.push(`┗━◈`)
  return linhas.join('\n')
}

// ── Resposta rápida sem prefixo ────────────────────────────────────────────────
function extrairTextoMensagem(msg = {}) {
  const m = msg.message || msg
  return (
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.imageMessage?.caption ||
    m?.videoMessage?.caption ||
    ''
  )
}

function extrairTextoCitado(msg = {}) {
  const m = msg.message || msg

  const ctx =
    m?.extendedTextMessage?.contextInfo ||
    m?.imageMessage?.contextInfo ||
    m?.videoMessage?.contextInfo ||
    {}

  const quoted = ctx?.quotedMessage
  if (!quoted) return ''

  return (
    quoted?.conversation ||
    quoted?.extendedTextMessage?.text ||
    quoted?.imageMessage?.caption ||
    quoted?.videoMessage?.caption ||
    ''
  )
}

function ehMensagemDoAkinator(texto = '') {
  return /AKINATOR/i.test(String(texto))
}

function respostaRapidaValida(texto = '') {
  const normalizada = String(texto).trim().toLowerCase()

  const mapa = {
    s: 's',
    sim: 's',

    n: 'n',
    nao: 'n',
    'não': 'n',

    nsei: 'nsei',
    'n sei': 'nsei',
    'nao sei': 'nsei',
    'não sei': 'nsei',

    t: 't',
    talvez: 't',

    tn: 'tn',
    'talvez nao': 'tn',
    'talvez não': 'tn'
  }

  return mapa[normalizada] || null
}

// ─────────────────────────────────────────────────────────────────────────────
module.exports = {
  name: 'akinator',
  description: 'Jogo do Akinator — adivinha o personagem que você pensou',
  category: 'cmds-aleatorios',
  aliases: ['aki', 'genio'],
  async execute({ columbina, from, info, args, reply, reagir }) {
    const jid    = info.key?.participant || from
    const sessoes = carregarSessoes()
    const sessaoId = gerarId(jid)
    const cmd  = (args[0] || '').toLowerCase().trim()
    const respostas = ['s', 'n', 'nsei', 't', 'tn']

    // ── Parar jogo ─────────────────────────────────────────────────────────
    if (cmd === 'parar' || cmd === 'stop' || cmd === 'sair') {
      if (!sessoes[jid]) return reply('❌ Você não tem nenhum jogo em andamento. Use *!akinator* para iniciar!')
      await chamarApi({ action: 'stop', id: sessaoId }).catch(() => {})
      delete sessoes[jid]
      salvarSessoes(sessoes)
      return reply('🔮 Jogo encerrado! Use *!akinator* para jogar novamente.')
    }

    // ── Voltar pergunta ────────────────────────────────────────────────────
    if (cmd === 'voltar' || cmd === 'back') {
      if (!sessoes[jid]) return reply('❌ Você não tem nenhum jogo em andamento. Use *!akinator* para iniciar!')
      await reagir('↩️')
      const data = await chamarApi({ action: 'back', id: sessaoId })
      if (!data.status) return reply(`❌ Não foi possível voltar: ${data.error || data.msg || 'Erro desconhecido'}`)
      sessoes[jid].passo = data.passo
      salvarSessoes(sessoes)
      return await columbina.sendMessage(from, { text: formatarPergunta(data, sessaoId) }, { quoted: info })
    }

    // ── Responder pergunta ─────────────────────────────────────────────────
    if (respostas.includes(cmd)) {
      if (!sessoes[jid]) return reply('❌ Nenhum jogo em andamento. Use *!akinator* para iniciar!')
      await reagir('💭')

      // Se estava aguardando confirmação de palpite (s/n)
      if (sessoes[jid].aguardandoConfirmacao) {
        if (cmd === 's') {
          delete sessoes[jid]
          salvarSessoes(sessoes)
          return reply([
            `╔━◈『 *AKINATOR* 』◈`,
            `┃`,
            `┃ 🎉 *ACERTEI! Sou o Akinator!*`,
            `┃ 𝄞 Até a próxima!`,
            `┗━◈`,
          ].join('\n'))
        } else {
          // Excluir palpite atual e tentar outro
          const data = await chamarApi({ action: 'exclude', id: sessaoId })
          if (!data.status) {
            delete sessoes[jid]
            salvarSessoes(sessoes)
            return reply('🔮 Você me venceu desta vez! Use *!akinator* para jogar novamente.')
          }
          if (data.adivinhou) {
            sessoes[jid].aguardandoConfirmacao = true
            salvarSessoes(sessoes)
            const thumb = data.foto || data.imagem
            if (thumb) {
              try {
                const imgRes    = await fetch(thumb)
                const imgBuffer = Buffer.from(await imgRes.arrayBuffer())
                return await columbina.sendMessage(from, { image: imgBuffer, caption: formatarPalpite(data) }, { quoted: info })
              } catch {}
            }
            return await columbina.sendMessage(from, { text: formatarPalpite(data) }, { quoted: info })
          }
          sessoes[jid].aguardandoConfirmacao = false
          salvarSessoes(sessoes)
          return await columbina.sendMessage(from, { text: formatarPergunta(data, sessaoId) }, { quoted: info })
        }
      }

      // Resposta normal à pergunta
      const mapR = { s: 's', n: 'n', nsei: 'nsei', t: 't', tn: 'tn' }
      const data = await chamarApi({ action: 'answer', id: sessaoId, r: mapR[cmd] })

      if (!data.status) {
        return reply(`❌ Erro: ${data.error || data.msg || 'Tente novamente'}`)
      }

      // Akinator adivinhou
      if (data.adivinhou) {
        sessoes[jid].aguardandoConfirmacao = true
        salvarSessoes(sessoes)
        const thumb = data.foto || data.imagem
        if (thumb) {
          try {
            const imgRes    = await fetch(thumb)
            const imgBuffer = Buffer.from(await imgRes.arrayBuffer())
            return await columbina.sendMessage(from, { image: imgBuffer, caption: formatarPalpite(data) }, { quoted: info })
          } catch {}
        }
        return await columbina.sendMessage(from, { text: formatarPalpite(data) }, { quoted: info })
      }

      // Próxima pergunta
      sessoes[jid].passo = data.passo
      salvarSessoes(sessoes)
      return await columbina.sendMessage(from, { text: formatarPergunta(data, sessaoId) }, { quoted: info })
    }

    // ── Iniciar novo jogo ──────────────────────────────────────────────────
    if (sessoes[jid]) {
      return reply([
        `╔━◈『 *AKINATOR* 』◈`,
        `┃`,
        `┃ 𝄞 Você já tem um jogo em andamento!`,
        `┃ 𝄞 Continue respondendo com *s*, *n*, *nsei*, *t* ou *tn*`,
        `┃ 𝄞 Ou use *!akinator parar* para encerrar`,
        `┗━◈`,
      ].join('\n'))
    }

    await reagir('🔮')

    const data = await chamarApi({ action: 'start', id: sessaoId })

    if (!data.status) {
      return reply(`❌ Erro ao iniciar o jogo: ${data.error || data.msg || 'Tente novamente'}`)
    }

    sessoes[jid] = { id: sessaoId, passo: 0, aguardandoConfirmacao: false, inicio: Date.now() }
    salvarSessoes(sessoes)

    await columbina.sendMessage(from, {
      text: [
        `╔━◈『 *AKINATOR* 』◈`,
        `┃`,
        `┃ 🔮 *Pense em um personagem...*`,
        `┃ 𝄞 Pode ser real, fictício, famoso,`,
        `┃ 𝄞 qualquer pessoa ou personagem!`,
        `┃`,
        `┃ 𝄞 Quando estiver pronto, veja abaixo:`,
        `┗━◈`,
      ].join('\n')
    }, { quoted: info })

    await new Promise(r => setTimeout(r, 1000))
    return await columbina.sendMessage(from, { text: formatarPergunta(data, sessaoId) }, { quoted: info })
  },

  // Permite responder/citar uma mensagem do Akinator apenas com:
  // s, n, nsei, t ou tn — sem precisar escrever !akinator.
  async onMessage({ sock, columbina, msg, message }) {
    const info = msg || message
    const bot = sock || columbina

    if (!info?.message || !bot) return
    if (info.key?.fromMe) return

    const texto = extrairTextoMensagem(info)
    const resposta = respostaRapidaValida(texto)

    // Não interfere em conversas comuns do grupo.
    if (!resposta) return

    // Se veio como comando normal, deixa o processador de comandos cuidar.
    if (String(texto).trim().startsWith('!')) return

    const citado = extrairTextoCitado(info)

    // Só aceita resposta sem prefixo quando o usuário CITOU/RESPONDEU
    // uma mensagem do próprio jogo. Isso evita que um simples "s" ou "n"
    // em uma conversa do grupo avance o Akinator acidentalmente.
    if (!ehMensagemDoAkinator(citado)) return

    const from = info.key?.remoteJid
    const jid = info.key?.participant || from

    if (!from || !jid) return

    const sessoes = carregarSessoes()

    // Não responde se essa pessoa não tiver partida ativa.
    if (!sessoes[jid]) return

    const reply = async textoResposta => {
      return bot.sendMessage(
        from,
        { text: String(textoResposta) },
        { quoted: info }
      )
    }

    const reagir = async emoji => {
      if (!emoji) return
      return bot.sendMessage(
        from,
        {
          react: {
            text: emoji,
            key: info.key
          }
        }
      )
    }

    // Reutiliza exatamente a mesma lógica do comando.
    // Assim !akinator s e uma resposta "s" se comportam igual.
    return module.exports.execute({
      columbina: bot,
      from,
      info,
      args: [resposta],
      reply,
      reagir
    })
  }
}
