'use strict'

const { addSecondaryOwner } = require('../../database/db.js')
const { isPrimaryOwner } = require('../../arquivos/js/ownerManager.js')

function idsDoParticipante(p) {
  return [...new Set([p?.id,p?.jid,p?.lid,p?.phoneNumber,p?.pn].filter(Boolean))]
}
function numero(v) { return String(v || '').split('@')[0].split(':')[0].replace(/\D/g,'') }
function mesmo(a,b) {
  if (!a || !b) return false
  if (a === b) return true
  if (String(a).endsWith('@lid') || String(b).endsWith('@lid')) return false
  return numero(a) && numero(a) === numero(b)
}

module.exports = {
  name: 'setdono',
  description: 'Define um dono secundário do bot',
  category: 'dono',
  aliases: ['adddono'],

  async execute({ columbina, from, info, args = [], reply, reagir, sender, groupMembers = [], config }) {
    if (!isPrimaryOwner(sender, config)) return reply('❌ Apenas o dono principal pode definir donos secundários!')

    const ctx = info?.message?.extendedTextMessage?.contextInfo || {}
    let alvo = ctx.participant || ctx.mentionedJid?.[0] || ''
    if (!alvo && args[0]) {
      const raw = String(args[0]).replace(/^@/,'')
      alvo = raw.includes('@') ? raw : (numero(raw) ? `${numero(raw)}@s.whatsapp.net` : '')
    }
    if (!alvo) return reply('❗ Use: !setdono @user')

    const membro = groupMembers.find(p => idsDoParticipante(p).some(id => mesmo(id, alvo)))
    const identidades = membro ? idsDoParticipante(membro) : [alvo]
    if (identidades.some(id => isPrimaryOwner(id, config))) return reply('ℹ️ Esse usuário já é o dono principal.')

    for (const id of identidades) addSecondaryOwner(id, sender)
    const mention = membro?.id || membro?.jid || membro?.phoneNumber || membro?.lid || alvo
    await reagir('👑').catch(()=>{})
    return columbina.sendMessage(from, {
      text: [
        '╔━◈『 *DONO SECUNDÁRIO* 』◈', '┃',
        `┃ 👑 @${String(mention).split('@')[0]} agora é dono secundário.`,
        '┃ 𝄞 Pode usar comandos de dono e possui',
        '┃ 𝄞 as proteções de proprietário do bot.',
        '┗━◈'
      ].join('\n'), mentions: [mention]
    }, { quoted: info })
  }
}
