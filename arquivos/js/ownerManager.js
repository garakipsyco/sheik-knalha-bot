'use strict'

const config = require('../../database/config.json')
const { isSecondaryOwner, listSecondaryOwners } = require('../../database/db.js')

function numero(valor) {
  return String(valor || '').split('@')[0].split(':')[0].replace(/\D/g, '')
}

function idsDonoPrincipal(cfg = config) {
  return [
    cfg?.NumeroDoDono,
    cfg?.NumeroDoDono ? `${numero(cfg.NumeroDoDono)}@s.whatsapp.net` : '',
    cfg?.LidDoDono,
    cfg?.DONO_JID,
    cfg?.DONO,
    cfg?.dono
  ].filter(Boolean)
}

function isPrimaryOwner(valor, cfg = config) {
  if (!valor) return false
  const raw = String(valor)
  const n = numero(raw)
  return idsDonoPrincipal(cfg).some(id => {
    id = String(id)
    if (id === raw) return true
    if (id.endsWith('@lid') || raw.endsWith('@lid')) return false
    const ni = numero(id)
    return Boolean(n && ni && n === ni)
  })
}

function isSecondaryOwnerIdentity(valor) {
  if (!valor) return false
  const raw = String(valor)
  if (isSecondaryOwner(raw)) return true
  if (raw.endsWith('@lid')) return false
  const n = numero(raw)
  if (!n) return false
  return isSecondaryOwner(n) || isSecondaryOwner(`${n}@s.whatsapp.net`)
}

function isOwner(valor, cfg = config) {
  return isPrimaryOwner(valor, cfg) || isSecondaryOwnerIdentity(valor)
}

function isOwnerAny(valores, cfg = config) {
  return [...(valores || [])].some(v => isOwner(v, cfg))
}

function isPrimaryOwnerAny(valores, cfg = config) {
  return [...(valores || [])].some(v => isPrimaryOwner(v, cfg))
}

function idsDoParticipante(participante) {
  if (!participante) return []
  if (typeof participante === 'string') return [participante]

  return [...new Set([
    participante.id,
    participante.jid,
    participante.lid,
    participante.phoneNumber,
    participante.pn
  ].filter(Boolean))]
}

function mesmaIdentidade(a, b) {
  if (!a || !b) return false

  const primeiro = String(a)
  const segundo = String(b)

  if (primeiro === segundo) return true

  // LID não deve ser comparado numericamente com telefone.
  if (primeiro.endsWith('@lid') || segundo.endsWith('@lid')) return false

  const na = numero(primeiro)
  const nb = numero(segundo)
  return Boolean(na && nb && na === nb)
}

function encontrarParticipante(participantes, identidade) {
  if (!Array.isArray(participantes) || !identidade) return null

  return participantes.find(participante =>
    idsDoParticipante(participante).some(id =>
      mesmaIdentidade(id, identidade)
    )
  ) || null
}

function isOwnerInGroup(valor, participantes, cfg = config) {
  // JID/telefone/LID já conhecido diretamente.
  if (isOwner(valor, cfg)) return true

  // Se a mensagem chegou como @lid, encontra o registro completo do membro
  // no metadata do grupo e testa também phoneNumber, pn, jid e lid.
  const participante = encontrarParticipante(participantes, valor)
  if (!participante) return false

  return isOwnerAny(idsDoParticipante(participante), cfg)
}

function isPrimaryOwnerInGroup(valor, participantes, cfg = config) {
  if (isPrimaryOwner(valor, cfg)) return true

  const participante = encontrarParticipante(participantes, valor)
  if (!participante) return false

  return isPrimaryOwnerAny(idsDoParticipante(participante), cfg)
}

function identidadesDaChaveMensagem(key = {}) {
  return [...new Set([
    key.participantAlt,
    key.remoteJidAlt,
    key.participant,
    key.remoteJid
  ].filter(Boolean))]
}

function isOwnerFromMessageKey(key, cfg = config) {
  return isOwnerAny(identidadesDaChaveMensagem(key), cfg)
}

function isPrimaryOwnerFromMessageKey(key, cfg = config) {
  return isPrimaryOwnerAny(identidadesDaChaveMensagem(key), cfg)
}

module.exports = {
  numero, idsDonoPrincipal, isPrimaryOwner, isSecondaryOwnerIdentity,
  isOwner, isOwnerAny, isPrimaryOwnerAny,
  idsDoParticipante, mesmaIdentidade, encontrarParticipante,
  isOwnerInGroup, isPrimaryOwnerInGroup,
  identidadesDaChaveMensagem, isOwnerFromMessageKey, isPrimaryOwnerFromMessageKey,
  listSecondaryOwners
}
