'use strict'

let getname = null

try {
  const userManager = require('../../arquivos/js/userManager.js')
  if (typeof userManager?.getname === 'function') getname = userManager.getname
} catch {}

function normalizarJid(valor) {
  if (!valor || typeof valor !== 'string') return ''
  const jid = valor.trim()
  if (!jid) return ''
  if (jid.includes('@')) return jid
  const numero = jid.replace(/\D/g, '')
  return numero ? `${numero}@s.whatsapp.net` : ''
}

function jidsDoParticipante(participante) {
  if (typeof participante === 'string') {
    const jid = normalizarJid(participante)
    return jid ? [jid] : []
  }

  if (!participante || typeof participante !== 'object') return []

  return [...new Set([
    participante.phoneNumber,
    participante.jid,
    participante.id,
    participante.lid
  ].map(normalizarJid).filter(Boolean))]
}

function numeroDoJid(jid) {
  return String(jid || '').split('@')[0]
}

function encontrarMembro(alvo, membros = []) {
  const idsAlvo = jidsDoParticipante(alvo)
  if (!idsAlvo.length || !Array.isArray(membros)) return null

  return membros.find(membro => {
    const idsMembro = jidsDoParticipante(membro)
    return idsAlvo.some(id => idsMembro.includes(id))
  }) || null
}

function melhorJid(membro, fallback = '') {
  const ids = jidsDoParticipante(membro)
  const fallbackNormalizado = normalizarJid(fallback)
  if (fallbackNormalizado && !ids.includes(fallbackNormalizado)) ids.push(fallbackNormalizado)

  return ids.find(id => id.endsWith('@s.whatsapp.net'))
    || ids.find(id => !id.endsWith('@lid'))
    || ids[0]
    || ''
}

function resolverJidNoGrupo(alvo, membros = []) {
  const membro = encontrarMembro(alvo, membros)
  return melhorJid(membro, typeof alvo === 'string' ? alvo : '')
}

function jidsRelacionados(alvo, membros = []) {
  const membro = encontrarMembro(alvo, membros)
  const ids = jidsDoParticipante(membro || alvo)
  const original = typeof alvo === 'string' ? normalizarJid(alvo) : ''
  if (original && !ids.includes(original)) ids.push(original)
  return ids
}

function mesmoParticipante(a, b, membros = []) {
  const idsA = jidsRelacionados(a, membros)
  const idsB = jidsRelacionados(b, membros)
  return idsA.some(id => idsB.includes(id))
}

function extrairNome(valor) {
  if (valor && typeof valor === 'object') {
    valor = valor.notify || valor.name || valor.pushName || valor.verifiedName || valor.businessName
  }

  if (typeof valor !== 'string') return ''
  const nome = valor.trim()
  if (!nome) return ''
  if (/@(?:lid|s\.whatsapp\.net)$/i.test(nome)) return ''
  if (/^\+?\d{6,}$/.test(nome.replace(/[\s()-]/g, ''))) return ''
  if (/^(sem nome|desconhecido|null|undefined)$/i.test(nome)) return ''
  return nome
}

function contatoSalvo(sock, jid) {
  const fontes = [sock?.sheikContactNames, sock?.contacts, sock?.store?.contacts]

  for (const fonte of fontes) {
    if (!fonte) continue
    const contato = fonte instanceof Map ? fonte.get(jid) : fonte[jid]
    const nome = extrairNome(contato)
    if (nome) return nome
  }

  return ''
}

async function resolverNomeParticipante({ sock, participante, membro, jid, membros = [] }) {
  const membroEncontrado = membro || encontrarMembro(participante || jid, membros)
  const ids = [...new Set([
    ...jidsDoParticipante(participante),
    ...jidsDoParticipante(membroEncontrado),
    ...jidsDoParticipante(jid)
  ])]

  for (const origem of [participante, membroEncontrado]) {
    const nome = extrairNome(origem)
    if (nome) return nome
  }

  for (const id of ids) {
    const nome = contatoSalvo(sock, id)
    if (nome) return nome
  }

  if (getname) {
    for (const id of ids) {
      for (const chave of [id, numeroDoJid(id)]) {
        try {
          const nome = extrairNome(await Promise.resolve(getname(chave)))
          if (nome) return nome
        } catch {}
      }
    }
  }

  if (typeof sock?.getName === 'function') {
    for (const id of ids) {
      try {
        const nome = extrairNome(await sock.getName(id))
        if (nome) return nome
      } catch {}
    }
  }

  return 'Novo membro'
}

module.exports = {
  encontrarMembro,
  jidsDoParticipante,
  jidsRelacionados,
  melhorJid,
  mesmoParticipante,
  normalizarJid,
  numeroDoJid,
  resolverJidNoGrupo,
  resolverNomeParticipante
}
