'use strict'
const g=require('../../database/games.js')
module.exports={
 name:'gamerank',
 category:'games',
 description:'Ranking geral dos minigames',
 aliases:['rankgames','rankjogos'],
 async execute({from,reply,isGroup}){
  if(!isGroup)return reply('❌ Apenas em grupos.')
  const rows=g.ranking(from,10)
  if(!rows.length)return reply('📭 Ainda não há pontuação de jogos neste grupo.')
  return reply([
   '╔━◈『 *RANKING DE JOGOS* 』◈','┃',
   ...rows.map((r,i)=>`┃ ${i+1}. ${r.display_name||'Jogador'} — ${r.points} pts | ${r.wins} vitórias`),
   '┗━◈'
  ].join('\n'))
 }
}
