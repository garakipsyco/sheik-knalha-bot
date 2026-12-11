'use strict'
const g=require('../../database/games.js')
const PEOPLE=[
 {a:['naruto','naruto uzumaki'],h:['Sou um ninja.','Uso uma faixa na cabeça.','Quero me tornar Hokage.']},
 {a:['goku'],h:['Sou um guerreiro.','Minha raça é Saiyajin.','Uso Kamehameha.']},
 {a:['batman'],h:['Sou um herói sem poderes.','Minha cidade é Gotham.','Minha identidade é Bruce Wayne.']},
 {a:['toph'],h:['Sou uma dobradora.','Sou cega.','Domino metal.']}
]
module.exports={name:'queme',category:'games',description:'Adivinhe com pistas progressivas',aliases:['quemé','quem'],
async execute({from,args=[],q,reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 let s=g.getSession(from,'queme')
 if(!s){const x=g.pick(PEOPLE);s=g.setSession(from,'queme',{...x,idx:0});return reply(`🕵️ *QUEM É?*\n\n💡 ${x.h[0]}\n\nUse *!queme dica* ou *!queme nome*`)}
 const cmd=String(args[0]||'').toLowerCase()
 if(cmd==='dica'){s.state.idx=Math.min(s.state.idx+1,s.state.h.length-1);g.setSession(from,'queme',s.state);return reply(`💡 Pista ${s.state.idx+1}: ${s.state.h[s.state.idx]}`)}
 const ans=String(q||'').trim().toLowerCase()
 if(s.state.a.includes(ans)){const pts=Math.max(5,18-s.state.idx*5);g.touchStat(from,g.normalizeIdentity(senderResolvido,senderAlt,sender),pushname,{plays:1,wins:1,points:pts});g.deleteSession(from,'queme');return reply(`🎯 Acertou! +${pts} pontos.`)}
 return reply('❌ Não é esse personagem.')
}}
