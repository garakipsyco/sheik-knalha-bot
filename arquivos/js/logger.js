const http = require('http')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const os = require('os')

const CONSOLE_DIR = path.join(__dirname, '..', '..', 'console')
const PORT = Number(process.env.SHEIK_CONSOLE_PORT || 3131)
const MAX_BUFFER = 2000
const MAX_LOG_QUERY = 500
const SESSION_TTL_MS = 12 * 60 * 60 * 1000
const RATE_WINDOW_MS = 10 * 60 * 1000
const BLOCK_TIME_MS = 15 * 60 * 1000
const MAX_FAILURES = 5
const COMMAND_WINDOW_MS = 60 * 1000
const MAX_COMMANDS_PER_WINDOW = 30
const PASSWORD_SALT = 'toph-console-auth-v1'
const PASSWORD_HASH = process.env.SHEIK_CONSOLE_PASSWORD_HASH || 'f6a271d98247a7bea88a96c0ced0d123009565173e70c82081fcf9b1b4d6b3ba'
const CONSOLE_USER = process.env.SHEIK_CONSOLE_USER || 'garakigg'
const BOOT_AT = Date.now()

const logBuffer = []
const sessions = new Map()
const attempts = new Map()
const streamClients = new Map()
let eventSequence = 0

const runtime = {
  whatsappConnected: false,
  botNumber: null,
  commandCount: null,
  connectedAt: null,
  disconnectedAt: null,
  lastEventAt: null,
  lastError: null
}

const metrics = {
  events: 0,
  messages: 0,
  groupMessages: 0,
  privateMessages: 0,
  errors: 0,
  warnings: 0,
  commandsExecuted: 0,
  commandFailures: 0,
  participantsJoined: 0,
  participantsLeft: 0,
  reconnects: 0,
  authSuccess: 0,
  authFailures: 0,
  requests: 0
}

const PUBLIC_FILES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json; charset=utf-8']],
  ['/sw.js', ['sw.js', 'application/javascript; charset=utf-8']],
  ['/icons/toph-icon.svg', [path.join('icons', 'toph-icon.svg'), 'image/svg+xml']],
  ['/icons/toph-icon-192.png', [path.join('icons', 'toph-icon-192.png'), 'image/png']],
  ['/icons/toph-icon-512.png', [path.join('icons', 'toph-icon-512.png'), 'image/png']]
])

function nowTime() {
  return new Date().toLocaleTimeString('pt-BR', { hour12: false })
}

function requestId() {
  return crypto.randomBytes(6).toString('hex')
}

function safeText(value, max = 1000) {
  return String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max)
}

function clientFingerprint(req) {
  const ip = getClientIp(req)
  return crypto.createHash('sha256').update(`toph:${ip}`).digest('hex').slice(0, 12)
}

function updateMetrics(event) {
  metrics.events += 1
  runtime.lastEventAt = event._ts

  if (event.type === 'grupo') {
    metrics.messages += 1
    metrics.groupMessages += 1
  } else if (event.type === 'pv') {
    metrics.messages += 1
    metrics.privateMessages += 1
  } else if (event.type === 'erro') {
    metrics.errors += 1
    runtime.lastError = event.text || 'Erro sem descrição'
    if (/conex[aã]o fechada|reconect/i.test(event.text || '')) metrics.reconnects += 1
  } else if (event.type === 'aviso') {
    metrics.warnings += 1
  } else if (event.type === 'participante') {
    if (event.acao === 'add') metrics.participantsJoined += 1
    if (event.acao === 'remove') metrics.participantsLeft += 1
  }
}

function writeStreamEvent(res, name, data) {
  try {
    res.write(`event: ${name}\n`)
    res.write(`data: ${JSON.stringify(data)}\n\n`)
    return true
  } catch {
    return false
  }
}

function broadcast(input) {
  const timestamp = Date.now()
  const event = {
    id: ++eventSequence,
    _ts: timestamp,
    iso: new Date(timestamp).toISOString(),
    time: input.time || nowTime(),
    level: input.level || 'info',
    source: input.source || 'bot',
    ...input
  }

  logBuffer.push(event)
  if (logBuffer.length > MAX_BUFFER) logBuffer.splice(0, logBuffer.length - MAX_BUFFER)
  updateMetrics(event)

  for (const [id, client] of streamClients) {
    if (!writeStreamEvent(client.res, 'log', event)) {
      streamClients.delete(id)
      try { client.res.end() } catch {}
    }
  }

  return event
}

function securityHeaders(contentType, id = '') {
  return {
    'Content-Type': contentType,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self' 'unsafe-inline'; worker-src 'self'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-Permitted-Cross-Domain-Policies': 'none',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    ...(id ? { 'X-Request-Id': id } : {})
  }
}

function sendJson(res, status, data, extraHeaders = {}, id = '') {
  if (res.writableEnded) return
  res.writeHead(status, {
    ...securityHeaders('application/json; charset=utf-8', id),
    ...extraHeaders
  })
  res.end(JSON.stringify(data))
}

function parseCookies(req) {
  const cookies = {}
  for (const part of String(req.headers.cookie || '').split(';')) {
    const separator = part.indexOf('=')
    if (separator < 1) continue
    const key = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()
    if (!key) continue
    try { cookies[key] = decodeURIComponent(value) } catch { cookies[key] = value }
  }
  return cookies
}

function getClientIp(req) {
  const cloudflareIp = req.headers['cf-connecting-ip']
  if (typeof cloudflareIp === 'string' && cloudflareIp.length < 64) return cloudflareIp
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  if (forwarded && forwarded.length < 64) return forwarded
  return req.socket.remoteAddress || 'unknown'
}

function constantTimeTextEqual(left, right) {
  const a = Buffer.from(String(left))
  const b = Buffer.from(String(right))
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

function passwordMatches(password) {
  const derived = crypto.pbkdf2Sync(String(password), PASSWORD_SALT, 210000, 32, 'sha256').toString('hex')
  return constantTimeTextEqual(derived, PASSWORD_HASH)
}

function sessionFromRequest(req, touch = true) {
  const token = parseCookies(req).sheik_session
  if (!token) return null
  const session = sessions.get(token)
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(token)
    return null
  }
  if (touch) session.expiresAt = Date.now() + SESSION_TTL_MS
  return { token, session }
}

function isAuthenticated(req) {
  return Boolean(sessionFromRequest(req))
}

function createSession(req) {
  const token = crypto.randomBytes(32).toString('hex')
  sessions.set(token, {
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS,
    client: clientFingerprint(req),
    commandWindowAt: Date.now(),
    commandCount: 0
  })
  const forwardedHttps = String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https'
  const secure = forwardedHttps || Boolean(req.socket.encrypted)
  return `sheik_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure ? '; Secure' : ''}`
}

function clearSession(req) {
  const current = sessionFromRequest(req, false)
  if (current) sessions.delete(current.token)
  return 'sheik_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
}

function rateState(ip) {
  const now = Date.now()
  let state = attempts.get(ip)
  if (!state || state.windowEndsAt <= now) {
    state = { failures: 0, windowEndsAt: now + RATE_WINDOW_MS, blockedUntil: 0 }
    attempts.set(ip, state)
  }
  return state
}

function retryAfterSeconds(ip) {
  const state = rateState(ip)
  return state.blockedUntil > Date.now() ? Math.ceil((state.blockedUntil - Date.now()) / 1000) : 0
}

function registerFailure(ip) {
  const state = rateState(ip)
  state.failures += 1
  if (state.failures >= MAX_FAILURES) state.blockedUntil = Date.now() + BLOCK_TIME_MS
}

function clearFailures(ip) {
  attempts.delete(ip)
}

function consumeCommandQuota(session) {
  const now = Date.now()
  if (session.commandWindowAt + COMMAND_WINDOW_MS <= now) {
    session.commandWindowAt = now
    session.commandCount = 0
  }
  session.commandCount += 1
  return session.commandCount <= MAX_COMMANDS_PER_WINDOW
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    let completed = false
    req.setEncoding('utf8')
    req.on('data', chunk => {
      if (completed) return
      body += chunk
      if (body.length > 8192) {
        completed = true
        reject(new Error('payload_too_large'))
      }
    })
    req.on('end', () => {
      if (completed) return
      completed = true
      try { resolve(JSON.parse(body || '{}')) } catch { reject(new Error('invalid_json')) }
    })
    req.on('error', error => {
      if (completed) return
      completed = true
      reject(error)
    })
  })
}

function servePublicFile(urlPath, res, id) {
  const descriptor = PUBLIC_FILES.get(urlPath)
  if (!descriptor) return false
  const [relativePath, contentType] = descriptor
  const filePath = path.join(CONSOLE_DIR, relativePath)
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(500, securityHeaders('text/plain; charset=utf-8', id))
      res.end('Arquivo do console nao encontrado: ' + relativePath)
      return
    }
    const headers = securityHeaders(contentType, id)
    if (urlPath === '/sw.js') headers['Service-Worker-Allowed'] = '/'
    res.writeHead(200, headers)
    res.end(data)
  })
  return true
}

function memorySnapshot() {
  const usage = process.memoryUsage()
  const mb = value => Math.round((value / 1024 / 1024) * 10) / 10
  return {
    rssMb: mb(usage.rss),
    heapUsedMb: mb(usage.heapUsed),
    heapTotalMb: mb(usage.heapTotal),
    externalMb: mb(usage.external),
    systemFreeMb: mb(os.freemem()),
    systemTotalMb: mb(os.totalmem())
  }
}

function statusSnapshot() {
  const now = Date.now()
  return {
    timestamp: now,
    iso: new Date(now).toISOString(),
    console: {
      online: true,
      port: PORT,
      uptimeMs: now - BOOT_AT,
      sessions: sessions.size,
      streamClients: streamClients.size,
      bufferedLogs: logBuffer.length,
      maxBufferedLogs: MAX_BUFFER
    },
    bot: {
      enabled: global.botLigado !== false,
      whatsappConnected: runtime.whatsappConnected,
      number: runtime.botNumber,
      commandCount: runtime.commandCount,
      connectedAt: runtime.connectedAt,
      disconnectedAt: runtime.disconnectedAt
    },
    process: {
      pid: process.pid,
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      uptimeMs: Math.round(process.uptime() * 1000),
      memory: memorySnapshot()
    },
    metrics: { ...metrics },
    lastEventAt: runtime.lastEventAt,
    lastError: runtime.lastError
  }
}

function filterLogs(url) {
  const since = Number.parseInt(url.searchParams.get('since') || '0', 10)
  const safeSince = Number.isFinite(since) && since >= 0 ? since : 0
  const requestedLimit = Number.parseInt(url.searchParams.get('limit') || '250', 10)
  const limit = Math.min(MAX_LOG_QUERY, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 250))
  const type = safeText(url.searchParams.get('type') || '', 32).toLowerCase()
  const level = safeText(url.searchParams.get('level') || '', 32).toLowerCase()
  const search = safeText(url.searchParams.get('search') || '', 120).toLowerCase()

  return logBuffer
    .filter(event => event._ts > safeSince)
    .filter(event => !type || event.type === type)
    .filter(event => !level || event.level === level)
    .filter(event => {
      if (!search) return true
      return JSON.stringify(event).toLowerCase().includes(search)
    })
    .slice(-limit)
}

function executeConsoleCommand(raw, req) {
  const command = safeText(raw, 64).trim().toLowerCase()
  const parts = command.split(/\s+/).filter(Boolean)
  if (parts.length !== 1 || !['/ping', '/status', '/botoff', '/boton'].includes(parts[0])) {
    const error = new Error('command_not_allowed')
    error.code = 'command_not_allowed'
    throw error
  }

  const started = process.hrtime.bigint()
  const client = clientFingerprint(req)
  const output = []
  let level = 'info'

  if (command === '/ping') {
    const latency = Number(process.hrtime.bigint() - started) / 1e6
    output.push('PONG // SHEIK-WATCH ONLINE')
    output.push(`LATÊNCIA INTERNA: ${latency.toFixed(3)}ms`)
    output.push(`BOT: ${global.botLigado !== false ? 'COMANDOS LIBERADOS' : 'COMANDOS BLOQUEADOS'}`)
    output.push(`WHATSAPP: ${runtime.whatsappConnected ? 'CONECTADO' : 'SEM CONFIRMAÇÃO'}`)
  }

  if (command === '/status') {
    const status = statusSnapshot()
    output.push(`PROCESSO: ONLINE // PID ${status.process.pid}`)
    output.push(`BOT: ${status.bot.enabled ? 'ON' : 'OFF'} // WHATSAPP: ${status.bot.whatsappConnected ? 'ONLINE' : 'OFFLINE/AGUARDANDO'}`)
    output.push(`UPTIME: ${Math.floor(status.process.uptimeMs / 1000)}s`)
    output.push(`MEMÓRIA: ${status.process.memory.heapUsedMb}MB heap // ${status.process.memory.rssMb}MB RSS`)
    output.push(`EVENTOS: ${status.metrics.events} // MENSAGENS: ${status.metrics.messages} // ERROS: ${status.metrics.errors}`)
    output.push(`STREAMS: ${status.console.streamClients} // SESSÕES: ${status.console.sessions}`)
  }

  if (command === '/botoff') {
    global.botLigado = false
    level = 'warning'
    output.push('BOT DESATIVADO PELO CONSOLE.')
    output.push('USUÁRIOS COMUNS NÃO PODERÃO EXECUTAR COMANDOS.')
    output.push('USE /boton PARA RESTAURAR O ATENDIMENTO.')
  }

  if (command === '/boton') {
    global.botLigado = true
    level = 'success'
    output.push('BOT ATIVADO PELO CONSOLE.')
    output.push('COMANDOS LIBERADOS PARA OS USUÁRIOS.')
  }

  metrics.commandsExecuted += 1
  broadcast({
    type: 'console',
    level,
    source: 'cyber-console',
    command,
    client,
    text: `${command} executado`,
    detail: { output }
  })

  return { ok: true, command, output, status: statusSnapshot() }
}

function startLogStream(req, res, current, id) {
  res.writeHead(200, {
    ...securityHeaders('text/event-stream; charset=utf-8', id),
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  })
  res.write('retry: 2500\n\n')

  const clientId = crypto.randomBytes(8).toString('hex')
  streamClients.set(clientId, { res, token: current.token, connectedAt: Date.now() })
  writeStreamEvent(res, 'status', statusSnapshot())

  const recent = logBuffer.slice(-100)
  for (const event of recent) writeStreamEvent(res, 'log', event)

  broadcast({
    type: 'security',
    level: 'info',
    source: 'console',
    text: 'Stream de telemetria conectado',
    detail: { client: current.session.client, streamId: clientId }
  })

  req.on('close', () => {
    streamClients.delete(clientId)
  })
}

async function handleRequest(req, res) {
  const id = requestId()
  metrics.requests += 1
  let url

  try {
    url = new URL(req.url, 'http://localhost')
  } catch {
    sendJson(res, 400, { error: 'bad_request', requestId: id }, {}, id)
    return
  }

  if (req.method === 'GET' && PUBLIC_FILES.has(url.pathname)) {
    servePublicFile(url.pathname, res, id)
    return
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, { ok: true, console: 'online', timestamp: Date.now() }, {}, id)
    return
  }

  if (req.method === 'GET' && url.pathname === '/api/auth/status') {
    sendJson(res, 200, { authenticated: isAuthenticated(req) }, {}, id)
    return
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/login') {
    const ip = getClientIp(req)
    const client = clientFingerprint(req)
    const retryAfter = retryAfterSeconds(ip)
    if (retryAfter > 0) {
      sendJson(res, 429, { error: 'rate_limited', retryAfter }, { 'Retry-After': String(retryAfter) }, id)
      return
    }

    let body
    try {
      body = await readJsonBody(req)
    } catch {
      sendJson(res, 400, { error: 'invalid_request' }, {}, id)
      return
    }

    const userOk = constantTimeTextEqual(String(body.username || '').trim(), CONSOLE_USER)
    const passwordOk = passwordMatches(body.password || '')
    if (!userOk || !passwordOk) {
      registerFailure(ip)
      metrics.authFailures += 1
      broadcast({
        type: 'security',
        level: 'warning',
        source: 'auth',
        text: 'Falha de autenticação no console',
        detail: { client, usernameLength: String(body.username || '').length }
      })
      const blockedFor = retryAfterSeconds(ip)
      if (blockedFor > 0) {
        sendJson(res, 429, { error: 'rate_limited', retryAfter: blockedFor }, { 'Retry-After': String(blockedFor) }, id)
      } else {
        sendJson(res, 401, { error: 'invalid_credentials' }, {}, id)
      }
      return
    }

    clearFailures(ip)
    metrics.authSuccess += 1
    broadcast({
      type: 'security',
      level: 'success',
      source: 'auth',
      text: 'Sessão administrativa autenticada',
      detail: { client }
    })
    sendJson(res, 200, { authenticated: true }, { 'Set-Cookie': createSession(req) }, id)
    return
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
    const current = sessionFromRequest(req, false)
    if (current) {
      broadcast({
        type: 'security',
        level: 'info',
        source: 'auth',
        text: 'Sessão administrativa encerrada',
        detail: { client: current.session.client }
      })
    }
    sendJson(res, 200, { authenticated: false }, { 'Set-Cookie': clearSession(req) }, id)
    return
  }

  const current = sessionFromRequest(req)
  if (!current) {
    sendJson(res, 401, { error: 'authentication_required' }, {}, id)
    return
  }

  if (req.method === 'GET' && (url.pathname === '/logs' || url.pathname === '/api/logs')) {
    sendJson(res, 200, filterLogs(url), {}, id)
    return
  }

  if (req.method === 'GET' && url.pathname === '/api/status') {
    sendJson(res, 200, statusSnapshot(), {}, id)
    return
  }

  if (req.method === 'GET' && url.pathname === '/api/logs/stream') {
    startLogStream(req, res, current, id)
    return
  }

  if (req.method === 'POST' && url.pathname === '/api/console/command') {
    if (String(req.headers['x-toph-console'] || '') !== 'command') {
      sendJson(res, 403, { error: 'console_header_required' }, {}, id)
      return
    }
    if (!consumeCommandQuota(current.session)) {
      sendJson(res, 429, { error: 'command_rate_limited', retryAfter: 60 }, { 'Retry-After': '60' }, id)
      return
    }

    let body
    try {
      body = await readJsonBody(req)
    } catch {
      sendJson(res, 400, { error: 'invalid_request' }, {}, id)
      return
    }

    try {
      sendJson(res, 200, executeConsoleCommand(body.command, req), {}, id)
    } catch (error) {
      metrics.commandFailures += 1
      broadcast({
        type: 'security',
        level: 'warning',
        source: 'cyber-console',
        text: 'Comando recusado pelo console',
        detail: { client: current.session.client, reason: error.code || 'invalid_command' }
      })
      sendJson(res, 400, {
        error: error.code || 'invalid_command',
        allowed: ['/ping', '/status', '/botoff', '/boton']
      }, {}, id)
    }
    return
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Allow': 'GET, POST, OPTIONS',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Request-Id': id
    }).end()
    return
  }

  sendJson(res, 404, { error: 'not_found', requestId: id }, {}, id)
}

let serverStarted = false
function startServer() {
  if (serverStarted) return
  serverStarted = true
  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch(error => {
      runtime.lastError = error.message
      broadcast({
        type: 'erro',
        level: 'error',
        source: 'http',
        text: `Falha interna no console: ${safeText(error.message, 240)}`
      })
      sendJson(res, 500, { error: 'internal_error' })
    })
  })

  server.on('clientError', (error, socket) => {
    try { socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n') } catch {}
    runtime.lastError = error.message
  })
  server.on('error', error => {
    process.stderr.write(`[CONSOLE] Erro no servidor: ${error.message}\n`)
  })
  server.listen(PORT, '127.0.0.1', () => {
    process.stdout.write(`[CONSOLE] Acesso seguro: http://localhost:${PORT}\n`)
    broadcast({
      type: 'console',
      level: 'success',
      source: 'watchdog',
      text: `SHEIK-WATCH ativo na porta ${PORT}`,
      detail: { pid: process.pid, node: process.version }
    })
  })
}

const cleanupTimer = setInterval(() => {
  const now = Date.now()
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token)
  }
  for (const [ip, state] of attempts) {
    if (state.windowEndsAt <= now && state.blockedUntil <= now) attempts.delete(ip)
  }
  for (const [id, client] of streamClients) {
    const session = sessions.get(client.token)
    if (!session || session.expiresAt <= now) {
      writeStreamEvent(client.res, 'session-expired', { timestamp: now })
      try { client.res.end() } catch {}
      streamClients.delete(id)
      continue
    }
    try { client.res.write(`: heartbeat ${now}\n\n`) } catch { streamClients.delete(id) }
  }
}, 20 * 1000)
cleanupTimer.unref()

if (process.env.SHEIK_CONSOLE_ENABLED === '1') startServer()

function ansiGradient(value, stops = [[75,75,82],[171,173,181],[245,245,248]]) {
  const text = String(value ?? '')
  if (!process.stdout.isTTY || process.env.NO_COLOR || !text) return text
  return Array.from(text).map((ch, i) => {
    const t = text.length < 2 ? 1 : i / (text.length - 1)
    const seg = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)))
    const local = t * (stops.length - 1) - seg
    const rgb = stops[seg].map((v, k) => Math.round(v + (stops[seg + 1][k] - v) * local))
    return `\x1b[38;2;${rgb.join(';')}m${ch}`
  }).join('') + '\x1b[0m'
}
function color(text, code) {
  return process.stdout.isTTY && !process.env.NO_COLOR ? `${code}${text}\x1b[0m` : String(text)
}
function tprint(tag, text) {
  process.stdout.write(`${color(nowTime(), '\x1b[90m')} ${tag} ${text}\n`)
}
function CyanLog(text) {
  const clean = safeText(text)
  tprint(ansiGradient('[SISTEMA]', [[57,112,130],[110,210,218]]), ansiGradient(clean))
  const commandMatch = clean.match(/(\d+)\s+comandos carregados|Total de comandos carregados:\s*(\d+)/i)
  if (commandMatch) runtime.commandCount = Number(commandMatch[1] || commandMatch[2])
  broadcast({ type: 'bot', level: 'info', source: 'bot', text: clean })
}
function GreenLog(text) {
  const clean = safeText(text)
  tprint(ansiGradient('[CONECTADO]', [[45,125,82],[120,235,155]]), ansiGradient(clean, [[80,160,105],[160,255,185]]))
  if (/bot conectado como/i.test(clean)) {
    runtime.whatsappConnected = true
    runtime.connectedAt = Date.now()
    runtime.botNumber = (clean.match(/\d{10,15}/) || [])[0] || runtime.botNumber
  }
  broadcast({ type: 'ok', level: 'success', source: 'connection', text: clean })
}
function RedLog(text) {
  const clean = safeText(text)
  tprint(ansiGradient('[ERRO]', [[145,35,35],[255,130,130]]), ansiGradient(clean, [[165,45,45],[255,155,155]]))
  if (/conex[aã]o fechada|loggedout|connectionreplaced/i.test(clean)) {
    runtime.whatsappConnected = false
    runtime.disconnectedAt = Date.now()
  }
  broadcast({ type: 'erro', level: 'error', source: 'bot', text: clean })
}
function MagentaLog(text) {
  const clean = safeText(text)
  tprint(ansiGradient('[INFO]', [[130,65,145],[220,150,225]]), ansiGradient(clean, [[160,100,180],[235,195,240]]))
  broadcast({ type: 'info', level: 'info', source: 'bot', text: clean })
}
function YellowLog(text) {
  const clean = safeText(text)
  tprint(ansiGradient('[AVISO]', [[170,125,35],[255,225,125]]), ansiGradient(clean, [[180,145,55],[255,225,125]]))
  broadcast({ type: 'aviso', level: 'warning', source: 'bot', text: clean })
}
function BannerLog() {
  tprint(ansiGradient('════════════════ SHEIK KNALHA ════════════════'), ansiGradient('Conexão WhatsApp estabelecida', [[95,160,115],[190,245,200]]))
}
function MsgLog({ tipo, grupo, grupoId, remetente, numero, tipoMensagem }) {
  const cleanSender = safeText(remetente || 'Sem nome', 100)
  const cleanNumber = safeText(numero || 'identificador indisponível', 32)
  const cleanKind = safeText(tipoMensagem || 'Desconhecida', 40)
  const hora = color(nowTime(), '\x1b[90m')
  if (tipo === 'GRUPO') {
    const cleanGroup = safeText(grupo || 'Grupo', 120)
    const cleanGroupId = safeText(grupoId || 'ID indisponível', 100)
    const label = ansiGradient('[GRUPO]', [[45,125,140],[130,230,205]])
    const detail = `${ansiGradient(cleanGroup, [[90,180,190],[190,250,225]])} ${color(`[${cleanGroupId}]`,'\x1b[90m')} ${color('←','\x1b[90m')} ${ansiGradient(cleanSender, [[175,125,210],[245,205,255]])} ${color(`[${cleanNumber}]`,'\x1b[96m')} ${color(`(${cleanKind})`,'\x1b[90m')}`
    tprint(label, `${hora} ${detail}`)
    broadcast({ type:'grupo', level:'info', source:'whatsapp', grupo:cleanGroup, grupoId:cleanGroupId, remetente:cleanSender, numero:cleanNumber, tipoMensagem:cleanKind, text:`${cleanGroup} <- ${cleanSender} (${cleanKind})` })
  } else {
    const label = ansiGradient('[PV]', [[135,70,160],[240,150,210]])
    const detail = `${ansiGradient(cleanSender, [[175,125,210],[245,205,255]])} ${color(`[${cleanNumber}]`,'\x1b[96m')} ${color(`(${cleanKind})`,'\x1b[90m')}`
    tprint(label, `${hora} ${detail}`)
    broadcast({ type:'pv', level:'info', source:'whatsapp', remetente:cleanSender, numero:cleanNumber, tipoMensagem:cleanKind, text:`${cleanSender} (${cleanKind})` })
  }
}

function ParticipanteLog({ acao, numero, grupo }) {
  const tags = { add: '[ENTROU]', remove: '[SAIU]  ', promote: '[PROMOV]', demote: '[REBX]  ' }
  const cleanNumber = safeText(numero, 32)
  const cleanGroup = safeText(grupo, 180)
  const label = ansiGradient(tags[acao] || '[PART]  ', [[105,100,130],[200,180,225]])
  tprint(label, `${color(nowTime(), '\x1b[90m')} ${ansiGradient(cleanNumber, [[90,160,190],[180,230,245]])} em ${ansiGradient(cleanGroup, [[90,180,190],[190,250,225]])}`)
  broadcast({
    type: 'participante',
    level: 'info',
    source: 'whatsapp',
    acao: safeText(acao, 24),
    numero: cleanNumber,
    grupo: cleanGroup,
    text: `${acao}: ${cleanNumber} em ${cleanGroup}`
  })
}

function ConsoleAuditLog(text, detail = {}) {
  return broadcast({
    type: 'console',
    level: 'info',
    source: 'integration',
    text: safeText(text),
    detail
  })
}

module.exports = {
  BannerLog,
  CyanLog,
  RedLog,
  GreenLog,
  MagentaLog,
  YellowLog,
  MsgLog,
  ParticipanteLog,
  ConsoleAuditLog,
  getRuntimeStatus: statusSnapshot
}
