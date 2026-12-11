'use strict'
const fs = require('fs')
const path = require('path')
const FILE = path.resolve(__dirname, '../../arquivos/json/antcarente_imunes.json')
function numero(v){ return String(v||'').split('@')[0].split(':')[0].replace(/\D/g,'') }
function carregar(){ try { return JSON.parse(fs.readFileSync(FILE,'utf8')) || {} } catch { return {} } }

module.exports = {
  name: 'imunelist',
  description: 'Lista imunidades manuais do Ant-Carente',
  category: 'admin',
  aliases: ['imunes','listimune'],

  async execute({ columbina, from, info, reply, isGroup, isAdm, isDono }) {
    if (!isGroup) return reply('❌ Apenas em grupos!')
    const dono = typeof isDono === 'function' ? isDono() : Boolean(isDono)
    if (!isAdm && !dono) return reply('❌ Apenas administradores!')

    const lista = carregar()[from] || []
    if (!lista.length) return reply('🛡️ Nenhum usuário possui imunidade manual neste grupo.')

    const linhas = lista.map((jid,i) => `┃ ${i+1}. *@${numero(jid) || String(jid).split('@')[0]}*`)
    return columbina.sendMessage(from, {
      text: [
        '╔━◈『 *IMUNES • ANT-CARENTE* 』◈',
        '┃',
        `┃ 𝄞 *Total »* ${lista.length}`,
        '┃',
        ...linhas,
        '┗━◈'
      ].join('\n'),
      mentions: lista
    }, { quoted: info })
  }
}
