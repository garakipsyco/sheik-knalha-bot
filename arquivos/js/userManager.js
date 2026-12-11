const fs = require('fs')
const path = require('path')
const { RedLog } = require('./logger.js')

const userDir = './database/users'
if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true })

const WhatsAppName = lid => `./database/users/${lid}.json`

function pushnames() {
  try {
    const folderPath = path.join('./database/users')
    const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.json'))
    return files.map(file => {
      try { return JSON.parse(fs.readFileSync(path.join(folderPath, file), 'utf8')) }
      catch { return null }
    }).filter(Boolean)
  } catch { return [] }
}

const existsLidData = (lid, type = 'lid') => {
  if (type === 'lid') return fs.existsSync(WhatsAppName(lid))
  if (type === 'jid') return pushnames().some(p => p.jid === lid)
  return false
}

const userLid = (lid, type = 'lid') => {
  if (type === 'lid') {
    try { return JSON.parse(fs.readFileSync(WhatsAppName(lid), 'utf-8')) }
    catch { return {} }
  }
  if (type === 'jid') {
    const data = pushnames().filter(p => p.jid === lid)
    return data[0] || null
  }
  return {}
}

const saveUserID = (lid, data) => {
  try { fs.writeFileSync(WhatsAppName(lid), JSON.stringify(data, null, 2)) }
  catch (e) { RedLog('Erro ao salvar user: ' + e) }
}

const getname = async (sock, jid) => {
  try {
    const contact = await sock.onWhatsApp(jid)
    return contact?.[0]?.notify || jid.split('@')[0]
  } catch { return jid.split('@')[0] }
}

const convertWhatsAppUser = (input, type = 'jid') => {
  if (!input) return null
  if (Array.isArray(input)) return input.map(i => convertWhatsAppUser(i, type)).filter(Boolean)[0] || null

  const str = String(input)
  if (str.includes('@s.whatsapp.net') && type === 'jid') return str
  if (!str.includes('@')) return `${str}@s.whatsapp.net`

  try {
    const list = pushnames()
    const found = str.endsWith('@lid')
      ? list.find(p => p.lid === str)
      : list.find(p => p.jid === str)
    if (found) {
      if (type === 'jid') return found.jid
      if (type === 'lid') return found.lid
    }
  } catch {}

  if (str.endsWith('@lid')) return str.replace('@lid', '@s.whatsapp.net')
  return str
}

const AddWhatsAppuser = async (sock, info) => {
  try {
    const jid = info.key?.participant || info.key?.remoteJid
    if (!jid || !jid.endsWith('@lid') && !jid.endsWith('@s.whatsapp.net')) return
    const lid = jid.endsWith('@lid') ? jid : null
    const phone = jid.endsWith('@s.whatsapp.net') ? jid : null
    const pushName = info.pushName || ''
    const key = lid || phone
    if (!key) return
    const fileName = WhatsAppName(key.replace('@', '_'))
    const data = { jid: phone, lid, name: pushName, updated: Date.now() }
    fs.writeFileSync(fileName, JSON.stringify(data, null, 2))
  } catch {}
}

module.exports = { existsLidData, userLid, saveUserID, convertWhatsAppUser, getname, AddWhatsAppuser, pushnames }
