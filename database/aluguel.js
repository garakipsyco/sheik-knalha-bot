'use strict'

const Database = require('better-sqlite3')
const path = require('path')

const DB_PATH = path.join(__dirname, 'bot.sqlite')
const db = new Database(DB_PATH)

db.pragma('journal_mode = WAL')
db.pragma('synchronous = NORMAL')

db.exec(`
CREATE TABLE IF NOT EXISTS rentals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL UNIQUE,
  group_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  plan_days INTEGER NOT NULL,
  starts_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  remaining_seconds INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rentals_status_expires
ON rentals(status, expires_at);

CREATE TABLE IF NOT EXISTS rental_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rental_id INTEGER,
  chat_id TEXT NOT NULL DEFAULT '',
  group_name TEXT NOT NULL DEFAULT '',
  event TEXT NOT NULL,
  actor_id TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rental_logs_created
ON rental_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS rental_notifications (
  rental_id INTEGER NOT NULL,
  notification_key TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (rental_id, notification_key)
);

CREATE TABLE IF NOT EXISTS rental_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`)

db.prepare(`
  INSERT OR IGNORE INTO rental_settings(key, value)
  VALUES ('enforcement', '0')
`).run()

const MONITOR_KEY = Symbol.for('sheik.rental.monitor.v1')
const BLOCK_NOTICE_COOLDOWN_MS = 2 * 60 * 1000
const blockedNotice = new Map()

const PLANOS_VALIDOS = new Set([7, 15, 25, 30])

const AVISOS = [
  { key: '3d', seconds: 3 * 86400, label: '3 dias' },
  { key: '1d', seconds: 1 * 86400, label: '1 dia' },
  { key: '6h', seconds: 6 * 3600, label: '6 horas' },
  { key: '1h', seconds: 1 * 3600, label: '1 hora' }
]

function nowSec() {
  return Math.floor(Date.now() / 1000)
}

function safeText(value, max = 500) {
  return String(value ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max)
}

function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM rental_settings WHERE key = ?').get(key)
  return row?.value ?? fallback
}

function setSetting(key, value) {
  db.prepare(`
    INSERT INTO rental_settings(key, value)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, String(value))
}

function isEnforcementEnabled() {
  return getSetting('enforcement', '0') === '1'
}

function setEnforcement(enabled) {
  setSetting('enforcement', enabled ? '1' : '0')
  return Boolean(enabled)
}

function getRental(chatId) {
  if (!chatId) return null
  return db.prepare('SELECT * FROM rentals WHERE chat_id = ?').get(chatId) || null
}

function listRentals(status = 'all') {
  if (status === 'active') {
    return db.prepare(`
      SELECT * FROM rentals
      WHERE status = 'active'
      ORDER BY expires_at ASC
    `).all()
  }

  if (status === 'expired') {
    return db.prepare(`
      SELECT * FROM rentals
      WHERE status = 'expired'
      ORDER BY expires_at DESC
    `).all()
  }

  if (status === 'paused') {
    return db.prepare(`
      SELECT * FROM rentals
      WHERE status = 'paused'
      ORDER BY updated_at DESC
    `).all()
  }

  return db.prepare(`
    SELECT * FROM rentals
    ORDER BY
      CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,
      expires_at ASC
  `).all()
}

function logRental(event, rental, actorId = '', details = '') {
  try {
    db.prepare(`
      INSERT INTO rental_logs(
        rental_id, chat_id, group_name, event, actor_id, details, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      rental?.id || null,
      rental?.chat_id || '',
      rental?.group_name || '',
      safeText(event, 80),
      safeText(actorId, 120),
      safeText(details, 1000),
      nowSec()
    )
  } catch {}
}

function listRentalLogs(limit = 20) {
  const n = Math.min(Math.max(Number(limit) || 20, 1), 100)
  return db.prepare(`
    SELECT * FROM rental_logs
    ORDER BY id DESC
    LIMIT ?
  `).all(n)
}

function clearNotifications(rentalId) {
  if (!rentalId) return
  db.prepare('DELETE FROM rental_notifications WHERE rental_id = ?').run(rentalId)
}

function upsertRental({
  chatId,
  groupName = '',
  days,
  actorId = '',
  note = '',
  mode = 'extend'
}) {
  const planDays = Number(days)
  if (!PLANOS_VALIDOS.has(planDays)) {
    throw new Error('Plano inválido. Use 7d, 15d, 25d ou 30d.')
  }
  if (!chatId?.endsWith('@g.us')) throw new Error('Aluguel só pode ser aplicado a grupos.')

  const now = nowSec()
  const old = getRental(chatId)
  let startsAt = now
  let expiresAt = now + planDays * 86400
  let event = 'rental_created'

  if (old && mode === 'extend') {
    const baseExpiry =
      old.status === 'active' && old.expires_at > now
        ? old.expires_at
        : now

    startsAt = old.starts_at || now
    expiresAt = baseExpiry + planDays * 86400
    event = old.status === 'active' && old.expires_at > now
      ? 'rental_extended'
      : 'rental_reactivated'
  }

  db.prepare(`
    INSERT INTO rentals(
      chat_id, group_name, status, plan_days, starts_at, expires_at,
      remaining_seconds, created_by, updated_by, note, created_at, updated_at
    ) VALUES (?, ?, 'active', ?, ?, ?, 0, ?, ?, ?, ?, ?)
    ON CONFLICT(chat_id) DO UPDATE SET
      group_name = excluded.group_name,
      status = 'active',
      plan_days = excluded.plan_days,
      starts_at = excluded.starts_at,
      expires_at = excluded.expires_at,
      remaining_seconds = 0,
      updated_by = excluded.updated_by,
      note = CASE
        WHEN excluded.note <> '' THEN excluded.note
        ELSE rentals.note
      END,
      updated_at = excluded.updated_at
  `).run(
    chatId,
    safeText(groupName, 200),
    planDays,
    startsAt,
    expiresAt,
    safeText(actorId, 120),
    safeText(actorId, 120),
    safeText(note, 500),
    now,
    now
  )

  const rental = getRental(chatId)
  clearNotifications(rental.id)
  logRental(event, rental, actorId, `Plano ${planDays}d; vence ${formatDate(expiresAt)}`)
  return { rental, event, previous: old }
}

function cancelRental(chatId, actorId = '', reason = '') {
  const rental = getRental(chatId)
  if (!rental) return null

  db.prepare(`
    UPDATE rentals
    SET status = 'cancelled', updated_by = ?, updated_at = ?
    WHERE chat_id = ?
  `).run(safeText(actorId,120), nowSec(), chatId)

  const updated = getRental(chatId)
  logRental('rental_cancelled', updated, actorId, reason || 'Cancelado manualmente')
  return updated
}

function pauseRental(chatId, actorId = '') {
  const rental = getRental(chatId)
  if (!rental || rental.status !== 'active') return null

  const remaining = Math.max(0, rental.expires_at - nowSec())
  db.prepare(`
    UPDATE rentals
    SET status = 'paused', remaining_seconds = ?, updated_by = ?, updated_at = ?
    WHERE chat_id = ?
  `).run(remaining, safeText(actorId,120), nowSec(), chatId)

  const updated = getRental(chatId)
  logRental('rental_paused', updated, actorId, `${remaining}s restantes`)
  return updated
}

function resumeRental(chatId, actorId = '') {
  const rental = getRental(chatId)
  if (!rental || rental.status !== 'paused') return null

  const remaining = Math.max(60, Number(rental.remaining_seconds) || 0)
  const expiresAt = nowSec() + remaining

  db.prepare(`
    UPDATE rentals
    SET status = 'active', expires_at = ?, remaining_seconds = 0,
        updated_by = ?, updated_at = ?
    WHERE chat_id = ?
  `).run(expiresAt, safeText(actorId,120), nowSec(), chatId)

  const updated = getRental(chatId)
  clearNotifications(updated.id)
  logRental('rental_resumed', updated, actorId, `Novo vencimento ${formatDate(expiresAt)}`)
  return updated
}

function markExpired(rental, reason = 'Prazo encerrado') {
  if (!rental || rental.status !== 'active') return rental

  db.prepare(`
    UPDATE rentals
    SET status = 'expired', updated_at = ?
    WHERE id = ? AND status = 'active'
  `).run(nowSec(), rental.id)

  const updated = getRental(rental.chat_id)
  logRental('rental_expired', updated, '', reason)
  return updated
}

function updateGroupName(chatId, name) {
  if (!chatId || !name) return
  db.prepare(`
    UPDATE rentals
    SET group_name = ?, updated_at = ?
    WHERE chat_id = ?
  `).run(safeText(name,200), nowSec(), chatId)
}

function checkRentalAccess(chatId) {
  if (!chatId?.endsWith('@g.us')) {
    return { allowed: true, reason: 'not_group', rental: null }
  }

  if (!isEnforcementEnabled()) {
    return { allowed: true, reason: 'enforcement_off', rental: getRental(chatId) }
  }

  let rental = getRental(chatId)
  if (!rental) return { allowed: false, reason: 'no_rental', rental: null }
  if (rental.status === 'paused') return { allowed: false, reason: 'paused', rental }
  if (rental.status === 'cancelled') return { allowed: false, reason: 'cancelled', rental }

  const now = nowSec()
  if (rental.status === 'active' && rental.expires_at <= now) {
    rental = markExpired(rental)
  }

  if (rental.status !== 'active') {
    return { allowed: false, reason: rental.status, rental }
  }

  return { allowed: true, reason: 'active', rental }
}

function shouldSendBlockedNotice(chatId) {
  const now = Date.now()
  const last = blockedNotice.get(chatId) || 0
  if (now - last < BLOCK_NOTICE_COOLDOWN_MS) return false
  blockedNotice.set(chatId, now)
  return true
}

function blockedMessage(access) {
  const reason = access?.reason
  const rental = access?.rental

  if (reason === 'paused') {
    return [
      '╔━◈『 *ALUGUEL DO BOT* 』◈',
      '┃',
      '┃ ⏸️ Licença temporariamente pausada.',
      '┃',
      '┃ Fale com o responsável pelo bot.',
      '┗━◈'
    ].join('\n')
  }

  if (reason === 'no_rental') {
    return [
      '╔━◈『 *ALUGUEL DO BOT* 』◈',
      '┃',
      '┃ 🔒 Este grupo não possui uma licença ativa.',
      '┃',
      '┃ Fale com o responsável pelo bot.',
      '┗━◈'
    ].join('\n')
  }

  return [
    '╔━◈『 *ALUGUEL DO BOT* 』◈',
    '┃',
    '┃ ⛔ A licença deste grupo venceu.',
    rental?.expires_at ? `┃ 📅 Vencimento » ${formatDate(rental.expires_at)}` : null,
    '┃',
    '┃ Renove o aluguel para liberar os comandos.',
    '┗━◈'
  ].filter(Boolean).join('\n')
}

function parsePlan(value) {
  const match = String(value || '').trim().toLowerCase().match(/^(\d+)\s*d(?:ias?)?$/)
  if (!match) return null
  const days = Number(match[1])
  return PLANOS_VALIDOS.has(days) ? days : null
}

function formatDate(ts) {
  if (!ts) return '—'
  return new Date(Number(ts) * 1000).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour12: false
  })
}

function formatRemaining(seconds) {
  let s = Math.max(0, Math.floor(Number(seconds) || 0))
  const d = Math.floor(s / 86400); s %= 86400
  const h = Math.floor(s / 3600); s %= 3600
  const m = Math.floor(s / 60)

  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function ownerJid(config = {}) {
  const raw =
    config.NumeroDoDono ||
    config.DONO_JID ||
    config.DONO ||
    config.dono ||
    ''
  if (!raw) return ''
  if (String(raw).includes('@')) return String(raw)
  const n = String(raw).replace(/\D/g,'')
  return n ? `${n}@s.whatsapp.net` : ''
}

async function sendOwnerLog(sock, config, title, rental, details = []) {
  const jid = ownerJid(config)
  if (!jid || !sock?.sendMessage) return false

  const lines = [
    '╔━◈『 *ALUGUEL • LOG* 』◈',
    '┃',
    `┃ 📌 ${title}`,
    rental?.group_name ? `┃ 🏷️ Grupo » ${rental.group_name}` : null,
    rental?.chat_id ? `┃ 🆔 ID » ${rental.chat_id}` : null,
    rental?.plan_days ? `┃ 📦 Plano » ${rental.plan_days} dias` : null,
    rental?.status ? `┃ 📍 Status » ${rental.status}` : null,
    rental?.expires_at ? `┃ 📅 Vence » ${formatDate(rental.expires_at)}` : null,
    ...details.filter(Boolean).map(v => `┃ ${v}`),
    '┗━◈'
  ].filter(Boolean)

  try {
    await sock.sendMessage(jid, { text: lines.join('\n') })
    return true
  } catch {
    return false
  }
}

async function sendGroupNotice(sock, rental, title, body) {
  if (!sock?.sendMessage || !rental?.chat_id) return false
  try {
    await sock.sendMessage(rental.chat_id, {
      text: [
        '╔━◈『 *ALUGUEL DO BOT* 』◈',
        '┃',
        `┃ ${title}`,
        `┃ 🏷️ Grupo » ${rental.group_name || 'Grupo'}`,
        `┃ 📅 Vencimento » ${formatDate(rental.expires_at)}`,
        body ? `┃ ${body}` : null,
        '┗━◈'
      ].filter(Boolean).join('\n')
    })
    return true
  } catch {
    return false
  }
}

function notificationSent(rentalId, key) {
  return Boolean(
    db.prepare(`
      SELECT 1 FROM rental_notifications
      WHERE rental_id = ? AND notification_key = ?
    `).get(rentalId, key)
  )
}

function markNotification(rentalId, key) {
  db.prepare(`
    INSERT OR IGNORE INTO rental_notifications(rental_id, notification_key, sent_at)
    VALUES (?, ?, ?)
  `).run(rentalId, key, nowSec())
}

async function refreshGroupName(sock, rental) {
  try {
    const meta = await sock.groupMetadata(rental.chat_id)
    const name = meta?.subject || rental.group_name
    if (name && name !== rental.group_name) {
      updateGroupName(rental.chat_id, name)
      return { ...rental, group_name: name }
    }
  } catch {}
  return rental
}

async function monitorOnce(sock, config) {
  if (!sock?.sendMessage) return
  const now = nowSec()
  const active = listRentals('active')

  for (let rental of active) {
    rental = await refreshGroupName(sock, rental)

    const remaining = rental.expires_at - now

    if (remaining <= 0) {
      const expired = markExpired(rental, 'Vencimento automático pelo monitor')
      const key = 'expired'

      if (!notificationSent(expired.id, key)) {
        markNotification(expired.id, key)

        await sendGroupNotice(
          sock,
          expired,
          '⛔ *LICENÇA ENCERRADA*',
          'Os comandos ficam bloqueados até a renovação.'
        )

        await sendOwnerLog(sock, config, '⛔ ALUGUEL VENCIDO', expired, [
          '⚠️ Comandos do grupo bloqueados.'
        ])
      }
      continue
    }

    for (const warning of AVISOS) {
      if (remaining <= warning.seconds && !notificationSent(rental.id, warning.key)) {
        markNotification(rental.id, warning.key)

        await sendGroupNotice(
          sock,
          rental,
          `⚠️ *Vence em ${warning.label}*`,
          'Entre em contato para renovar sem interrupção.'
        )

        await sendOwnerLog(
          sock,
          config,
          `⚠️ ALUGUEL VENCE EM ${warning.label.toUpperCase()}`,
          rental,
          [`⏳ Restante » ${formatRemaining(remaining)}`]
        )

        logRental(`warning_${warning.key}`, rental, '', `${remaining}s restantes`)
      }
    }
  }
}

function startRentalMonitor(sock, config = {}) {
  const globalObj = globalThis

  if (!globalObj[MONITOR_KEY]) {
    globalObj[MONITOR_KEY] = {
      sock,
      config,
      timer: null,
      running: false
    }
  }

  const state = globalObj[MONITOR_KEY]
  state.sock = sock
  state.config = config

  if (state.timer) return state

  const run = async () => {
    if (state.running) return
    state.running = true
    try {
      await monitorOnce(state.sock, state.config)
    } catch {}
    finally {
      state.running = false
    }
  }

  run()
  state.timer = setInterval(run, 60_000)
  state.timer.unref?.()
  return state
}

function isRentalCommand(name) {
  return String(name || '').toLowerCase() === 'aluguel'
}

module.exports = {
  db,
  PLANOS_VALIDOS,
  parsePlan,
  formatDate,
  formatRemaining,
  getRental,
  listRentals,
  listRentalLogs,
  upsertRental,
  cancelRental,
  pauseRental,
  resumeRental,
  checkRentalAccess,
  shouldSendBlockedNotice,
  blockedMessage,
  isEnforcementEnabled,
  setEnforcement,
  logRental,
  sendOwnerLog,
  startRentalMonitor,
  isRentalCommand
}
