'use strict'

const { removeSecondaryOwner, listSecondaryOwners } = require('../../database/db.js')
const { isPrimaryOwner } = require('../../arquivos/js/ownerManager.js')

function idsDoParticipante(p) { return [...new Set([p?.id,p?.jid,p?.lid,p?.phoneNumber,p?.pn].filter(Boolean))] }
function numero(v) { return String(v || '').split('@')[0].split(':')[0].replace(/\D/g,'') }
function mesmo(a,b) {
  if (!a || !b) return false
  if (a === b) return true
  if (String(a).endsWith('@lid') || String(b).endsWith('@lid')) return false
  return numero(a) && numero(a) === numero(b)
}

module.exports = {
  name: 'rmdono',
  description: 'Remove um dono secundário do bot',
  category: 'dono',
  aliases: ['deldono','removedono'],

  async execute({ columbina, from, info, args = [], reply, reagir, sender, groupMembers = [], config }) {
    if (!isPrimaryOwner(sender, config)) return reply('❌ Apenas o dono principal pode remover donos secundários!')

    const ctx = info?.message?.extendedTextMessage?.contextInfo || {}
    let alvo = ctx.participant || ctx.mentionedJid?.[0] || ''
    if (!alvo && args[0]) {
      const raw=String(args[0]).replace(/^@/,'')
      alvo=raw.includes('@') ? raw : (numero(raw) ? `${numero(raw)}@s.whatsapp.net` : '')
    }
    if (!alvo) return reply('❗ Use: !rmdono @user')
    if (isPrimaryOwner(alvo, config)) return reply('❌ O dono principal não pode ser removido por este comando.')

    const membro = groupMembers.find(p => idsDoParticipante(p).some(id => mesmo(id, alvo)))
    const relacionados = new Set(membro ? idsDoParticipante(membro) : [alvo])
    const rows = listSecondaryOwners()
    let removidos = 0
    for (const row of rows) {
      if ([...relacionados].some(id => mesmo(id, row.user_id))) {
        removidos += Number(removeSecondaryOwner(row.user_id)?.changes || 0)
      }
    }
    if (!removidos) return reply('ℹ️ Esse usuário não é dono secundário.')
    const mention=membro?.id || membro?.jid || membro?.phoneNumber || membro?.lid || alvo
    await reagir('✅').catch(()=>{})
    return columbina.sendMessage(from, {
      text: `✅ @${String(mention).split('@')[0]} não é mais dono secundário.`, mentions:[mention]
    }, { quoted: info })
  }
}
