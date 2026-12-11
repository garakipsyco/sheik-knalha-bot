'use strict'

const {
  normalizeJid,
  getPhoneNumberFromId
} = require('../../arquivos/js/exports.js')

const { isOwner } = require('../../arquivos/js/ownerManager.js')

const DONO_FIXO_NUMERO = ''
const DONO_FIXO_JID = ''
const DONO_FIXO_LID = ''

function numeroDe(jid) {
  return String(jid || '').split('@')[0].replace(/\D/g, '')
}

function usuarioEhDono(sender, isDono) {
  if (typeof isDono === 'function') {
    try {
      if (isDono()) return true
    } catch {}
  }

  try {
    if (isOwner(sender)) return true
  } catch {}

  const raw = String(sender || '')
  const num = numeroDe(raw)

  return Boolean(
    (DONO_FIXO_JID && raw === DONO_FIXO_JID) ||
    (DONO_FIXO_NUMERO && num === DONO_FIXO_NUMERO) ||
    (DONO_FIXO_NUMERO && raw === DONO_FIXO_NUMERO)
  )
}

function obterAlvo({ info, args = [] }) {
  const contextInfo = info?.message?.extendedTextMessage?.contextInfo

  let target =
    contextInfo?.participant ||
    contextInfo?.mentionedJid?.[0] ||
    null

  if (!target && args[0]) {
    const raw = String(args[0]).replace(/^@/, '')
    target = raw.includes('@')
      ? raw
      : `${raw.replace(/\D/g, '')}@s.whatsapp.net`
  }

  return target
}

function idsRelacionados(target, groupMembers = []) {
  const ids = new Set()

  const add = value => {
    if (!value || typeof value !== 'string') return
    ids.add(value)

    try {
      const normal = normalizeJid(value)
      if (normal) ids.add(normal)
    } catch {}
  }

  add(target)

  const member = groupMembers.find(item => {
    const memberIds = [
      item?.id,
      item?.jid,
      item?.lid,
      item?.phoneNumber
    ].filter(Boolean)

    return memberIds.includes(target)
  })

  if (member) {
    add(member.id)
    add(member.jid)
    add(member.lid)
    add(member.phoneNumber)
  }

  if (target?.endsWith('@lid')) {
    try {
      add(getPhoneNumberFromId(target, groupMembers))
    } catch {}
  }

  return [...ids]
}

module.exports = {
  DONO_FIXO_NUMERO,
  DONO_FIXO_JID,
  DONO_FIXO_LID,
  numeroDe,
  usuarioEhDono,
  obterAlvo,
  idsRelacionados
}
