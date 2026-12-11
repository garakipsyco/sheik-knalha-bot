'use strict'

const fs = require('fs')
const path = require('path')

const FILE = path.resolve(__dirname, '../../arquivos/json/antcarente_imunes.json')

function carregar() {
  try {
    if (!fs.existsSync(FILE)) return {}
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'))
    return d && typeof d === 'object' ? d : {}
  } catch { return {} }
}
function salvar(d) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2), 'utf8')
}
function numero(v) {
  return String(v || '').split('@')[0].split(':')[0].replace(/\D/g, '')
}
function ids(p) {
  return [...new Set([p?.id,p?.jid,p?.lid,p?.phoneNumber,p?.pn].filter(Boolean))]
}
function mesmo(a,b) {
  if (!a || !b) return false
  if (a === b) return true
  if (String(a).endsWith('@lid') || String(b).endsWith('@lid')) return false
  return numero(a) && numero(a) === numero(b)
}

module.exports = {
  name: 'imune',
  description: 'Adiciona/remove imunidade manual do Ant-Carente',
  category: 'admin',
  aliases: ['antimune'],

  async execute({ columbina, from, info, args = [], reply, reagir, isGroup, isAdm, isDono, groupMembers = [] }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    const dono = typeof isDono === 'function' ? isDono() : Boolean(isDono)
    if (!isAdm && !dono) return reply('❌ Apenas administradores!')

    const ctx = info?.message?.extendedTextMessage?.contextInfo || {}
    let alvo = ctx.participant || ctx.mentionedJid?.[0] || ''
    if (!alvo && args[0]) {
      const raw = String(args[0]).replace(/^@/, '')
      alvo = raw.includes('@') ? raw : (numero(raw) ? `${numero(raw)}@s.whatsapp.net` : '')
    }
    if (!alvo) return reply('❌ Use: *!imune @user* ou responda à mensagem do usuário.')

    const membro = groupMembers.find(p => ids(p).some(id => mesmo(id, alvo)))
    const relacionados = membro ? ids(membro) : [alvo]
    const principal = membro?.id || membro?.jid || membro?.phoneNumber || membro?.pn || membro?.lid || alvo

    const dados = carregar()
    const lista = Array.isArray(dados[from]) ? dados[from] : []
    const index = lista.findIndex(item => relacionados.some(id => mesmo(item,id)))

    if (index >= 0) {
      lista.splice(index,1)
      if (lista.length) dados[from] = lista
      else delete dados[from]
      salvar(dados)
      await reagir?.('❌').catch(()=>{})
      return columbina.sendMessage(from, {
        text: `🛡️ Imunidade do Ant-Carente removida de @${numero(principal) || String(principal).split('@')[0]}.`,
        mentions: [principal]
      }, { quoted: info })
    }

    lista.push(principal)
    dados[from] = [...new Set(lista)]
    salvar(dados)
    await reagir?.('🛡️').catch(()=>{})
    return columbina.sendMessage(from, {
      text: [
        '╔━◈『 *IMUNIDADE • ANT-CARENTE* 』◈',
        '┃',
        `┃ 🛡️ @${numero(principal) || String(principal).split('@')[0]} agora está imune.`,
        '┃ 𝄞 O Ant-Carente não irá punir',
        '┃ 𝄞 nem apagar mensagens desse usuário.',
        '┗━◈'
      ].join('\n'),
      mentions: [principal]
    }, { quoted: info })
  }
}
