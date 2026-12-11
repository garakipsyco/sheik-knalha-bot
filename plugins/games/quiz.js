'use strict'
const g=require('../../database/games.js')
const Q=[
 {c:'anime',q:'Qual é o nome do protagonista de Naruto?',a:['naruto','naruto uzumaki']},
 {c:'anime',q:'Em Dragon Ball, qual é a raça de Goku?',a:['saiyajin','saiyan']},
 {c:'games',q:'Qual empresa criou Minecraft originalmente?',a:['mojang']},
 {c:'games',q:'Qual encanador é mascote da Nintendo?',a:['mario']},
 {c:'filmes',q:'Qual é o nome do planeta de Avatar?',a:['pandora']},
 {c:'geral',q:'Qual é a capital do Japão?',a:['toquio','tóquio','tokyo']},
 {c:'geral',q:'Quantos lados tem um hexágono?',a:['6','seis']}
]
module.exports={name:'quiz',category:'games',description:'Quiz por categorias',aliases:['pergunta'],
async execute({from,args=[],q,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const cat=String(args[0]||'').toLowerCase(), existing=g.getSession(from,'quiz')
 if(!existing||['anime','games','filmes','geral','novo'].includes(cat)){
  const pool=cat&&cat!=='novo'?Q.filter(x=>x.c===cat):Q
  const item=g.pick(pool.length?pool:Q),state={...item,started:g.now()}
  g.setSession(from,'quiz',state)
  return reply(`╔━◈『 *QUIZ • ${item.c.toUpperCase()}* 』◈\n┃\n┃ ❓ ${item.q}\n┃\n┃ Responda: *!quiz sua resposta*\n┗━◈`)
 }
 const answer=String(q||'').trim().toLowerCase()
 if(!answer)return reply('❗ Responda a pergunta ou use !quiz anime/games/filmes/geral.')
 if(existing.state.a.includes(answer)){
  const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),elapsed=Math.max(1,g.now()-existing.state.started),pts=Math.max(5,20-Math.floor(elapsed/5))
  g.touchStat(from,key,pushname,{plays:1,wins:1,points:pts});g.economyReward(from,g.economyKey(senderResolvido,senderAlt,sender),pushname,pts*5)
  g.deleteSession(from,'quiz');await reagir('✅').catch(()=>{})
  return reply(`✅ *Correto, ${pushname}!* +${pts} pontos e G$ ${pts*5}.`)
 }
 return reply('❌ Resposta incorreta. Tente novamente.')
}}
