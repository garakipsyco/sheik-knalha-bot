'use strict'
const g=require('../../database/games.js')
const LETTERS='ABCDEFGHILMNPQRSTUV'.split('')
module.exports={name:'adedonha',category:'games',description:'Adedonha/Stop multiplayer',aliases:['stopgame'],
async execute({from,args=[],q,reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),cmd=String(args[0]||'').toLowerCase();let s=g.getSession(from,'adedonha')
 if(!s||cmd==='novo'){
  const letter=g.pick(LETTERS),st={letter,answers:{},started:g.now()}
  g.setSession(from,'adedonha',st);return reply(`📝 *ADEDONHA / STOP*\n\n🔤 Letra: *${letter}*\nCategorias: Nome | Animal | Comida | Lugar | Objeto\n\nResponda:\n*!adedonha Ana|Arara|Arroz|Argentina|Anel*`)
 }
 const st=s.state
 if(cmd==='resultado'){
  const rows=Object.values(st.answers);if(!rows.length)return reply('📭 Ninguém respondeu.')
  rows.sort((a,b)=>b.score-a.score);for(const r of rows)g.touchStat(from,r.key,r.name,{plays:1,wins:r===rows[0]?1:0,points:r.score})
  g.deleteSession(from,'adedonha');return reply(['🏁 *RESULTADO ADEDONHA*','',...rows.map((r,i)=>`${i+1}. ${r.name} — ${r.score} pts`)].join('\n'))
 }
 const text=String(q||'').trim(),parts=text.split('|').map(x=>x.trim())
 if(parts.length!==5)return reply('❗ Formato: !adedonha Nome|Animal|Comida|Lugar|Objeto')
 let score=0;for(const x of parts)if(x&&x[0]?.toUpperCase()===st.letter)score+=10
 st.answers[key]={key,name:pushname,parts,score};g.setSession(from,'adedonha',st)
 return reply(`✅ Resposta registrada: *${score}/50 pontos*.\nQuando todos terminarem: *!adedonha resultado*`)
}}
