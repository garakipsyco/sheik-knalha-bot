'use strict'
const eco=require('../../database/economia.js')
module.exports={name:'ricos',description:'Ranking dos membros mais ricos do grupo',category:'rpg',aliases:['rankbanco','rankmoney'],
async execute({from,reply,isGroup}){if(!isGroup)return reply('❌ Apenas em grupos.');const r=eco.ranking(from,10);if(!r.length)return reply('📭 Ainda não existem contas econômicas neste grupo.');return reply(['╔━◈『 *MAIS RICOS DO GRUPO* 』◈','┃',...r.map((x,i)=>`┃ ${i+1}. ${x.display_name||'Usuário'} — *${eco.fmt(x.total)}*`),'┗━◈'].join('\n'))}}
