'use strict'

/**
 * sheikChat.js — Auto-reply no PV e chamada por nome no grupo ("sheik ...")
 * Coloque em: arquivos/js/sheikChat.js
 */

const fs    = require('fs')
const path  = require('path')
const http  = require('http')
const https = require('https')

// ─── Arquivo de controle: grupos com chat ativo ──────────────────────────────
const CHAT_GRUPOS_FILE = path.join(__dirname, '..', '..', 'arquivos', 'json', 'sheik_chat_grupos.json')

function carregarGruposAtivos () {
  try {
    if (fs.existsSync(CHAT_GRUPOS_FILE)) {
      const data = JSON.parse(fs.readFileSync(CHAT_GRUPOS_FILE, 'utf8'))
      return new Set(data.grupos || [])
    }
  } catch {}
  return new Set()
}

function salvarGruposAtivos (set) {
  try {
    fs.writeFileSync(CHAT_GRUPOS_FILE, JSON.stringify({ grupos: Array.from(set) }, null, 2), 'utf8')
  } catch {}
}

const gruposAtivos = carregarGruposAtivos()

function ativarGrupo (groupId) { gruposAtivos.add(groupId); salvarGruposAtivos(gruposAtivos) }
function desativarGrupo (groupId) { gruposAtivos.delete(groupId); salvarGruposAtivos(gruposAtivos) }
function grupoEstaAtivo (groupId) { return gruposAtivos.has(groupId) }

// ─── Descoberta dinâmica de comandos dos plugins ─────────────────────────────
// Escaneia plugins/<categoria>/*.js lendo o TEXTO do arquivo com regex —
// sem usar require(), evitando efeitos colaterais de inicialização dos plugins.
// Cache de 2 minutos: novos plugins aparecem sem reiniciar o bot.

const PLUGINS_DIR = path.join(__dirname, '..', '..', 'plugins')
const CATEGORIAS   = [
  'admin', 'dono', 'cmds-aleatorios', 'resenha', 'downloads',
  'efeitos', 'midias', 'inteligencia-ia', 'rpg', 'premium', 'menu'
]

let _cacheComandos   = null
let _cacheExpiresAt  = 0
const CACHE_TTL_MS   = 2 * 60 * 1000   // 2 minutos

// Extrai um valor de string de uma propriedade no source do plugin.
// Suporta: name: 'foo', name: "foo", name: `foo`
function extrairString (src, campo) {
  const re = new RegExp(campo + '\\s*[=:]\\s*[\'"`]([^\'"` \\n]+)[\'"`]')
  const m = re.exec(src)
  return m ? m[1] : null
}

// Extrai array de strings: aliases: ['a', 'b', "c"]
function extrairArray (src, campo) {
  const re = new RegExp(campo + '\\s*[=:]\\s*\\[([^\\]]*)]')
  const m = re.exec(src)
  if (!m) return []
  return Array.from(m[1].matchAll(/['"`]([^'"`]+)['"`]/g)).map(x => x[1])
}

function descobrirComandos () {
  const agora = Date.now()
  if (_cacheComandos && agora < _cacheExpiresAt) return _cacheComandos

  const porCategoria = {}

  for (const cat of CATEGORIAS) {
    const dir = path.join(PLUGINS_DIR, cat)
    if (!fs.existsSync(dir)) continue

    let arquivos
    try { arquivos = fs.readdirSync(dir).filter(f => f.endsWith('.js')) }
    catch { continue }

    for (const arquivo of arquivos) {
      try {
        const src      = fs.readFileSync(path.join(dir, arquivo), 'utf8')
        const nome     = extrairString(src, 'name')
        if (!nome) continue                         // sem name → não é plugin válido

        const categoria = extrairString(src, 'category') || cat
        if (!porCategoria[categoria]) porCategoria[categoria] = []

        const entrada = { nome }
        const aliases = extrairArray(src, 'aliases')
        if (aliases.length) entrada.aliases = aliases

        const desc = extrairString(src, 'description')
        if (desc) entrada.descricao = desc

        porCategoria[categoria].push(entrada)
      } catch { /* arquivo ilegível: ignora */ }
    }
  }

  _cacheComandos  = porCategoria
  _cacheExpiresAt = agora + CACHE_TTL_MS
  return porCategoria
}

function construirListaComandos () {
  const comandos = descobrirComandos()
  const categorias = Object.keys(comandos)

  if (categorias.length === 0) return 'Nenhum comando encontrado nos plugins.'

  return categorias.map(cat => {
    const lista = comandos[cat].map(c => {
      let linha = `!${c.nome}`
      if (c.aliases && c.aliases.length) linha += ` (também: !${c.aliases.join(', !')})`
      if (c.descricao) linha += ` — ${c.descricao}`
      return linha
    }).join('\n  ')
    return `[${cat}]\n  ${lista}`
  }).join('\n\n')
}

// ─── Montagem dinâmica do prompt de sistema ───────────────────────────────────
function buildSystemPrompt () {
  return `Você é Sheik Knalha, um assistente de WhatsApp. Responda sempre em português do Brasil a menos que o usuário peça outro idioma.

IDENTIDADE:
- Nome: Sheik Knalha
- Criador: Sheik

REGRAS DE FORMATAÇÃO (obrigatórias):
- Escreva de forma natural e conversacional, como se fosse uma pessoa falando
- Não use markdown como **negrito**, _itálico_ ou ~~tachado~~
- Não use emojis temáticos ou decorativos no início/fim das respostas (ex: 🪨, 🤖, ✨, 🔥)
- Pode usar emojis leves e naturais quando fizerem sentido na conversa, mas sem exagerar
- Não repita seu nome ou se apresente em toda resposta — só mencione quem você é se perguntarem diretamente
- Não use cabeçalhos, listas com marcadores ou estruturas de texto exageradas
- Prefira respostas curtas e diretas quando a pergunta for simples

SEUS COMANDOS DISPONÍVEIS (lista atualizada automaticamente dos plugins):
${construirListaComandos()}

Quando perguntarem sobre você, seus comandos ou como usar alguma função, explique de forma amigável e natural. Use a lista acima como fonte de verdade — ela reflete exatamente os comandos instalados no momento.`
}

// ─── Requisição HTTP/HTTPS nativa (sem depender de fetch global) ─────────────
function httpGet (url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http
    const req = mod.get(url, { timeout: 30000 }, (res) => {
      let raw = ''
      res.on('data', (chunk) => { raw += chunk })
      res.on('end', () => {
        const status = res.statusCode || 0
        if (status < 200 || status >= 300) {
          // Resposta não-2xx (ex: 520 Cloudflare, 502, 503…): não tenta parsear
          reject(new Error(`API indisponível (HTTP ${status})`))
          return
        }
        try { resolve(JSON.parse(raw)) }
        catch (e) {
          // Resposta 200 mas corpo não é JSON (ex: página HTML de erro)
          const trecho = raw.replace(/<[^>]*>/g, '').trim().slice(0, 80)
          reject(new Error(trecho || `resposta inesperada do servidor (${status})`))
        }
      })
    })
    req.on('error', reject)
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout na requisição')) })
  })
}

// ─── Chamada da API ChatGPT ──────────────────────────────────────────────────
async function chamarChatGPT (pergunta, sessionId) {
  const apiKeys = ['garakigg', 'freekey']
  // Constrói o prompt com a lista de comandos atualizada em cada chamada
  const textoCompleto = buildSystemPrompt() + '\n\nUsuário: ' + pergunta

  for (const apikey of apiKeys) {
    try {
      const q = encodeURIComponent(textoCompleto)
      const s = sessionId ? '&session=' + encodeURIComponent(sessionId) : ''
      const url = `https://zone.api.br/api/v2/chatgpt?apikey=${apikey}&text=${q}${s}`
      const json = await httpGet(url)
      if (json && json.status && json.result) {
        return { ok: true, texto: String(json.result).trim() }
      }
    } catch (e) {
      if (apikey === apiKeys[apiKeys.length - 1]) {
        return { ok: false, erro: e.message || 'erro desconhecido' }
      }
    }
  }
  return { ok: false, erro: 'todas as keys falharam' }
}

// ─── Handler PV ──────────────────────────────────────────────────────────────
async function handlePrivateAutoReply ({ budy, from, info, sender, botSock }) {
  if (!budy || budy.length < 2) return false
  try {
    await botSock.sendMessage(from, { react: { text: '🤔', key: info.key } })
    const sessionId = (sender || '').split('@')[0]
    const resp = await chamarChatGPT(budy, sessionId)
    if (!resp.ok) {
      await botSock.sendMessage(from, { react: { text: '❌', key: info.key } })
      await botSock.sendMessage(from, { text: 'Poxa, não consegui responder agora. A API de IA está fora do ar ou sobrecarregada. Tenta de novo em instantes!' }, { quoted: info })
      return true
    }
    await botSock.sendMessage(from, { react: { text: '✅', key: info.key } })
    await botSock.sendMessage(from, { text: resp.texto }, { quoted: info })
    return true
  } catch (e) {
    return false
  }
}

// ─── Handler grupo ("sheik ...") ──────────────────────────────────────────────
async function handleGroupTrigger ({ budy, from, info, sender, botSock }) {
  if (!budy) return false
  const norm = budy.trim().toLowerCase()
  if (!norm.startsWith('sheik ') && norm !== 'sheik') return false
  if (!grupoEstaAtivo(from)) return false

  const pergunta = budy.trim().slice(4).trim()
  if (!pergunta) {
    await botSock.sendMessage(from, { text: 'Oi! Me manda uma pergunta junto, tipo: sheik quem é você?' }, { quoted: info })
    return true
  }
  try {
    await botSock.sendMessage(from, { react: { text: '🤔', key: info.key } })
    const sessionId = 'g' + (from || '').split('@')[0] + '_' + (sender || '').split('@')[0]
    const resp = await chamarChatGPT(pergunta, sessionId)
    if (!resp.ok) {
      await botSock.sendMessage(from, { react: { text: '❌', key: info.key } })
      await botSock.sendMessage(from, { text: 'Poxa, não consegui responder agora. A API de IA está fora do ar ou sobrecarregada. Tenta de novo em instantes!' }, { quoted: info })
      return true
    }
    await botSock.sendMessage(from, { react: { text: '✅', key: info.key } })
    await botSock.sendMessage(from, { text: resp.texto }, { quoted: info })
    return true
  } catch {
    return false
  }
}

module.exports = { handlePrivateAutoReply, handleGroupTrigger, ativarGrupo, desativarGrupo, grupoEstaAtivo }
