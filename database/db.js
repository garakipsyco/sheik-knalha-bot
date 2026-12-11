// Banco de dados SQLite para recursos avançados (rankings, advertências, mutes, etc.)
const Database = require('better-sqlite3')
const path = require('path')
const fs = require('fs')

const dbDir = path.join(__dirname, '../arquivos/json')
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true })

const dbPath = path.join(__dirname, 'bot.sqlite')
const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('synchronous = NORMAL')

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity (
  chat_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  messages INTEGER NOT NULL DEFAULT 0,
  media INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (chat_id, user_id)
);

CREATE TABLE IF NOT EXISTS warnings (
  chat_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (chat_id, user_id)
);

CREATE TABLE IF NOT EXISTS warning_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  admin_id TEXT,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS mutes (
  chat_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  until_ts INTEGER NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (chat_id, user_id)
);

CREATE TABLE IF NOT EXISTS bot_admins (
  chat_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  added_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (chat_id, user_id)
);

CREATE TABLE IF NOT EXISTS secondary_owners (
  user_id TEXT PRIMARY KEY,
  added_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS groups (
  chat_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  participants INTEGER DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  level TEXT NOT NULL DEFAULT 'info',
  event TEXT NOT NULL,
  chat_id TEXT,
  user_id TEXT,
  message TEXT
);
`)

// Settings
function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
  return row?.value ?? fallback
}

function setSetting(key, value) {
  db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, String(value))
}

function seedDefaults(defaults = {}) {
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  for (const [key, value] of Object.entries(defaults)) {
    insert.run(key, String(value))
  }
}

// Activity
function recordActivity(chatId, userId, isMedia = false) {
  db.prepare(`
    INSERT INTO activity (chat_id, user_id, messages, media)
    VALUES (?, ?, 1, ?)
    ON CONFLICT(chat_id, user_id) DO UPDATE SET
      messages = messages + 1,
      media = media + excluded.media,
      updated_at = datetime('now')
  `).run(chatId, userId, isMedia ? 1 : 0)
}

function topActivity(chatId, limit = 5) {
  return db.prepare(`
    SELECT user_id, messages, media, (messages + media * 2) as score
    FROM activity WHERE chat_id = ?
    ORDER BY score DESC LIMIT ?
  `).all(chatId, limit)
}

function listActivity(chatId, limit = 50) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 100))

  return db.prepare(`
    SELECT
      user_id,
      messages,
      media,
      updated_at,
      (messages + media * 2) AS score
    FROM activity
    WHERE chat_id = ?
    ORDER BY score DESC, updated_at DESC
    LIMIT ?
  `).all(chatId, safeLimit)
}

// Warnings
function addWarningEvent(chatId, userId, adminId = '', reason = '') {
  db.prepare(`
    INSERT INTO warning_events (chat_id, user_id, admin_id, reason)
    VALUES (?, ?, ?, ?)
  `).run(chatId, userId, adminId, reason)
  db.prepare(`
    INSERT INTO warnings (chat_id, user_id, count)
    VALUES (?, ?, 1)
    ON CONFLICT(chat_id, user_id) DO UPDATE SET
      count = count + 1,
      updated_at = datetime('now')
  `).run(chatId, userId)
  const row = db.prepare('SELECT count FROM warnings WHERE chat_id = ? AND user_id = ?').get(chatId, userId)
  return row?.count || 1
}

function getWarningCount(chatId, userId) {
  const row = db.prepare('SELECT count FROM warnings WHERE chat_id = ? AND user_id = ?').get(chatId, userId)
  return row?.count || 0
}

function clearWarnings(chatId, userId) {
  db.prepare('DELETE FROM warnings WHERE chat_id = ? AND user_id = ?').run(chatId, userId)
  db.prepare('DELETE FROM warning_events WHERE chat_id = ? AND user_id = ?').run(chatId, userId)
}

// Mutes
function muteUser(chatId, userId, untilTs, reason = '') {
  db.prepare(`
    INSERT INTO mutes (chat_id, user_id, until_ts, reason)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(chat_id, user_id) DO UPDATE SET
      until_ts = excluded.until_ts,
      reason = excluded.reason,
      created_at = datetime('now')
  `).run(chatId, userId, untilTs, reason)
}

function unmuteUser(chatId, userId) {
  db.prepare('DELETE FROM mutes WHERE chat_id = ? AND user_id = ?').run(chatId, userId)
}

function getActiveMute(chatId, userId) {
  const now = Math.floor(Date.now() / 1000)
  const row = db.prepare('SELECT * FROM mutes WHERE chat_id = ? AND user_id = ? AND until_ts > ?').get(chatId, userId, now)
  return row || null
}

function cleanExpiredMutes() {
  const now = Math.floor(Date.now() / 1000)
  db.prepare('DELETE FROM mutes WHERE until_ts <= ?').run(now)
}

// Administradores internos do bot
function addBotAdmin(chatId, userId, addedBy = '') {
  db.prepare(`
    INSERT INTO bot_admins (chat_id, user_id, added_by)
    VALUES (?, ?, ?)
    ON CONFLICT(chat_id, user_id) DO UPDATE SET
      added_by = excluded.added_by,
      created_at = datetime('now')
  `).run(chatId, userId, addedBy)
}

function removeBotAdmin(chatId, userId) {
  return db.prepare(
    'DELETE FROM bot_admins WHERE chat_id = ? AND user_id = ?'
  ).run(chatId, userId)
}

function isBotAdmin(chatId, userId) {
  if (!chatId || !userId) return false
  return Boolean(
    db.prepare(
      'SELECT 1 FROM bot_admins WHERE chat_id = ? AND user_id = ? LIMIT 1'
    ).get(chatId, userId)
  )
}

function listBotAdmins(chatId) {
  return db.prepare(`
    SELECT user_id, added_by, created_at
    FROM bot_admins
    WHERE chat_id = ?
    ORDER BY created_at ASC
  `).all(chatId)
}

// Donos secundários do bot (globais)
function addSecondaryOwner(userId, addedBy = '') {
  if (!userId) return false
  db.prepare(`
    INSERT INTO secondary_owners (user_id, added_by)
    VALUES (?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      added_by = excluded.added_by,
      created_at = datetime('now')
  `).run(String(userId), String(addedBy || ''))
  return true
}

function removeSecondaryOwner(userId) {
  if (!userId) return { changes: 0 }
  return db.prepare('DELETE FROM secondary_owners WHERE user_id = ?').run(String(userId))
}

function isSecondaryOwner(userId) {
  if (!userId) return false
  return Boolean(db.prepare(
    'SELECT 1 FROM secondary_owners WHERE user_id = ? LIMIT 1'
  ).get(String(userId)))
}

function listSecondaryOwners() {
  return db.prepare(`
    SELECT user_id, added_by, created_at
    FROM secondary_owners
    ORDER BY created_at ASC
  `).all()
}

// Logs
function logEvent({ level = 'info', event, chatId = '', userId = '', message = '' }) {
  try {
    db.prepare(`
      INSERT INTO logs (level, event, chat_id, user_id, message)
      VALUES (?, ?, ?, ?, ?)
    `).run(level, event, chatId, userId, message)
  } catch {}
}

module.exports = {
  db,
  getSetting, setSetting, seedDefaults,
  recordActivity, topActivity, listActivity,
  addWarningEvent, getWarningCount, clearWarnings,
  muteUser, unmuteUser, getActiveMute, cleanExpiredMutes,
  addBotAdmin, removeBotAdmin, isBotAdmin, listBotAdmins,
  addSecondaryOwner, removeSecondaryOwner, isSecondaryOwner, listSecondaryOwners,
  logEvent
}
