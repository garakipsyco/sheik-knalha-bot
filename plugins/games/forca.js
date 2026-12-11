'use strict'
const g=require('../../database/games.js')
const WORDS=[
 ['anime','naruto','Ninja de Konoha'],['anime','sukuna','Rei das Maldições'],['games','minecraft','Blocos e sobrevivência'],
 ['games','zelda','Princesa de Hyrule'],['geral','abacaxi','Fruta tropical'],['geral','astronauta','Profissão espacial'],
 ['filmes','avatar','Pandora'],['filmes','matrix','Realidade simulada'],['anime','goku','Saiyajin'],['games','fortnite','Battle royale']
]
const mask=(w,h)=>[...w].map(c=>h.includes(c)?c:'_').join(' ')
module.exports={name:'forca',category:'games',description:'Jogo da forca multiplayer',aliases:['hangman'],
async execute({from,args=[],q,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const cmd=String(args[0]||'').toLowerCase(),key=g.normalizeIdentity(senderResolvido,senderAlt,sender)
 let s=g.getSession(from,'forca')
 if(!s||cmd==='novo'||cmd==='iniciar'){
  const [cat,word,hint]=g.pick(WORDS),state={word,cat,hint,hits:[],used:[],errors:0,max:6}
  s=g.setSession(from,'forca',state)
  return reply(`╔━◈『 *FORCA* 』◈\n┃\n┃ 🎯 Categoria » ${cat}\n┃ 💡 Dica » ${hint}\n┃ ❤️ Erros » 0/${state.max}\n┃\n┃ ${mask(word,[])}\n┃\n┃ Use *!forca a* ou *!forca palavra*\n┗━◈`)
 }
 if(cmd==='parar'){g.deleteSession(from,'forca');return reply('🛑 Jogo da forca encerrado.')}
 const guess=String(q||'').trim().toLowerCase()
 if(!guess)return reply(`🎯 ${mask(s.state.word,s.state.hits)}\nUsadas: ${s.state.used.join(', ')||'nenhuma'}`)
 const st=s.state
 if(guess===st.word){
  g.touchStat(from,key,pushname,{plays:1,wins:1,points:20});g.economyReward(from,g.economyKey(senderResolvido,senderAlt,sender),pushname,120)
  g.deleteSession(from,'forca');await reagir('🏆').catch(()=>{})
  return reply(`🏆 *ACERTOU!* ${pushname} descobriu *${st.word.toUpperCase()}* e ganhou 20 pts + G$ 120.`)
 }
 if(guess.length===1&&/[a-záéíóúãõç]/i.test(guess)){
  if(st.used.includes(guess))return reply('⚠️ Essa letra já foi usada.')
  st.used.push(guess)
  if(st.word.includes(guess))st.hits.push(guess);else st.errors++
  if([...new Set(st.word)].every(c=>st.hits.includes(c))){
   g.touchStat(from,key,pushname,{plays:1,wins:1,points:20});g.deleteSession(from,'forca')
   return reply(`🏆 *${pushname} venceu!* Palavra: *${st.word.toUpperCase()}*`)
  }
  if(st.errors>=st.max){g.deleteSession(from,'forca');return reply(`💀 Acabaram as tentativas. A palavra era *${st.word.toUpperCase()}*.`)}
  g.setSession(from,'forca',st)
  return reply(`╔━◈『 *FORCA* 』◈\n┃ ❤️ Erros » ${st.errors}/${st.max}\n┃ ${mask(st.word,st.hits)}\n┃ Letras » ${st.used.join(', ')}\n┗━◈`)
 }
 return reply('❌ Tente uma letra ou a palavra completa.')
}}
