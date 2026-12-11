const fs = require('fs')
const path = require('path')
const axios = require('axios')
const { RedLog } = require('./logger.js')

let downloadContentFromMessage
const _baileysReady = import('@systemzero/baileys').then(m => { downloadContentFromMessage = m.downloadContentFromMessage })

const getGroupAdmins = (participants) => {
  if (!participants || !Array.isArray(participants)) return []
  return participants
    .filter(p => p.admin === 'admin' || p.admin === 'superadmin')
    .map(p => {
      let base = p.phoneNumber ?? p.id ?? p.jid
      if (!base) return null
      if (base.endsWith('@lid') && p.phoneNumber) base = p.phoneNumber
      return base
    })
    .filter(Boolean)
}

const getMembros = (participants) => {
  if (!participants || !Array.isArray(participants)) return []
  return participants
    .filter(p => !p.admin)
    .map(p => {
      let raw = p.phoneNumber ?? p.id ?? p.jid
      if (!raw) return null
      if (raw.endsWith('@lid') && p.phoneNumber) raw = p.phoneNumber
      return raw
    })
    .filter(Boolean)
}

const getPhoneNumberFromId = (lidId, members) => {
  if (!lidId || !members || !Array.isArray(members)) return lidId
  if (lidId && lidId.includes('@s.whatsapp.net') && lidId.length < 35 && lidId.match(/^55\d{10,13}@/)) {
    return lidId
  }
  const member = members.find(m => {
    const idNum = m.id?.split('@')[0]
    const phoneNum = m.phoneNumber?.split('@')[0]
    const targetNum = lidId?.split('@')[0]
    return m.id === lidId || m.phoneNumber === lidId || idNum === targetNum || phoneNum === targetNum
  })
  if (member?.phoneNumber) return member.phoneNumber
  // CORREÇÃO: NÃO converter @lid para @s.whatsapp.net quando não achar o membro.
  // Isso corromperia o LID em um JID falso, quebrando a checagem isDono.
  // Retorna o lidId original para que a checagem por LID em isDono funcione.
  return lidId
}

const getMemberName = (jid, members) => {
  if (!jid || !members) return null
  const phoneNumber = jid.split('@')[0]
  const member = members.find(m => {
    const phoneNum = m.phoneNumber?.split('@')[0]
    return phoneNum === phoneNumber
  })
  return member?.name || member?.pushName || null
}

const getFileBuffer = async (mediaKey, mediaType) => {
  if (!mediaKey) throw new Error('Mensagem não fornecida')
  try {
    await _baileysReady
    const stream = await downloadContentFromMessage(mediaKey, mediaType)
    let buffer = Buffer.from([])
    for await (const chunk of stream) {
      buffer = Buffer.concat([buffer, chunk])
    }
    return buffer
  } catch (err) {
    RedLog(`Erro no downloadContentFromMessage: ${err.message}`)
    throw err
  }
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

const fetchJson = async (url, options = {}) => {
  const response = await axios({ url, ...options })
  return response.data
}

const fetchBuffer = async (url, timeoutMs = 15000) => {
  const response = await axios.get(url, { responseType: 'arraybuffer', timeout: timeoutMs })
  return Buffer.from(response.data)
}

const getRandom = (ext) => {
  if (!fs.existsSync('./temp')) fs.mkdirSync('./temp', { recursive: true })
  return `./temp/${Date.now()}_${Math.floor(Math.random() * 10000)}${ext}`
}

const addNumberMais = (numero) => {
  if (!numero) return '0'
  const num = numero.split('@')[0]
  if (num.startsWith('55')) return `+${num}`
  return num
}

const identArroba = (numero) => {
  if (!numero) return ''
  if (numero.includes('@')) return numero
  return `${numero}@s.whatsapp.net`
}

const inputToJid = (input) => {
  if (!input) return null
  let clean = input.toString().replace(/[^0-9]/g, '')
  if (clean.length >= 10 && clean.length <= 15) return `${clean}@s.whatsapp.net`
  return null
}

const normalizeJid = (jid = '') => String(jid).replace(/:\d+@/, '@')

const onlyDigits = (value = '') => String(value).replace(/\D/g, '')

const formatDuration = (seconds) => {
  if (!seconds || !Number.isFinite(Number(seconds))) return '?:??'
  const s = Math.floor(Number(seconds))
  const m = Math.floor(s / 60)
  const h = Math.floor(m / 60)
  if (h > 0) return `${h}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

const randomItem = (arr) => arr[Math.floor(Math.random() * arr.length)]

module.exports = {
  getGroupAdmins, getMembros, getPhoneNumberFromId, getMemberName,
  getFileBuffer, sleep, fetchJson, fetchBuffer, getRandom,
  addNumberMais, identArroba, inputToJid,
  normalizeJid, onlyDigits, formatDuration, randomItem
}
