'use strict'
const eco=require('../../database/economia.js')

module.exports={
 name:'rankcarreira',
 description:'Ranking profissional do grupo',
 category:'rpg',
 aliases:['topcarreira','ranktrabalho'],

 async execute({from,reply,isGroup}){
  if(!isGroup)return reply('❌ Apenas em grupos.')
  const rows=eco.careerRanking(from,10)
  if(!rows.length)return reply('📭 Ainda não existem carreiras registradas neste grupo.')

  return reply([
   '╔━◈『 *RANKING PROFISSIONAL* 』◈','┃',
   ...rows.map((r,i)=>`┃ ${i+1}. ${r.display_name||'Usuário'} — ${r.job} • ${eco.careerRankName(r)}`),
   '┗━◈'
  ].join('\n'))
 }
}
