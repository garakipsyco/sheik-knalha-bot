'use strict'
const g=require('../../database/games.js')
const WORDS=['naruto','minecraft','abacaxi','programador','whatsapp','dragao','samurai','galaxia','vampiro','toph']
const shuffle=w=>[...w].sort(()=>Math.random()-.5).join('').toUpperCase()
module.exports={name:'anagrama',category:'games',description:'Descubra a palavra embaralhada',aliases:['embaralhada'],
async execute({from,q,reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 let s=g.getSession(from,'anagrama')
 if(!s){const word=g.pick(WORDS);s=g.setSession(from,'anagrama',{word,mix:shuffle(word)});return reply(`🔀 *ANAGRAMA*\n\n🎯 ${s.state.mix}\n\nResponda: *!anagrama palavra*`)}
 const a=String(q||'').trim().toLowerCase()
 if(a===s.state.word){g.touchStat(from,g.normalizeIdentity(senderResolvido,senderAlt,sender),pushname,{plays:1,wins:1,points:12});g.deleteSession(from,'anagrama');return reply(`✅ Acertou! A palavra era *${a.toUpperCase()}*.`)}
 return reply('❌ Ainda não. Tente outra vez.')
}}
