'use strict'
const g=require('../../database/games.js')
const FLAGS=[
 ['br','Brasil',['brasil','brazil']],['jp','Japão',['japao','japão','japan']],['ca','Canadá',['canada','canadá']],
 ['mx','México',['mexico','méxico']],['ar','Argentina',['argentina']],['de','Alemanha',['alemanha','germany']],
 ['fr','França',['franca','frança','france']],['it','Itália',['italia','itália','italy']],['kr','Coreia do Sul',['coreia do sul','coreia','south korea']]
]
module.exports={name:'imagemquiz',category:'games',description:'Adivinhe o país pela imagem da bandeira',aliases:['quizimagem','flagquiz'],
async execute({columbina,from,args=[],q,info,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 let s=g.getSession(from,'imagemquiz')
 if(!s||String(args[0]||'').toLowerCase()==='novo'){
  const [cc,name,answers]=g.pick(FLAGS),state={cc,name,answers,started:g.now()}
  g.setSession(from,'imagemquiz',state)
  return columbina.sendMessage(from,{image:{url:`https://flagcdn.com/w320/${cc}.png`},caption:'🖼️ *IMAGEM QUIZ*\n\nQue país é esse?\nResponda: *!imagemquiz nome*'},{quoted:info})
 }
 const ans=String(q||'').trim().toLowerCase()
 if(!ans)return reply('❗ Responda com o nome do país.')
 if(s.state.answers.includes(ans)){
  const key=g.normalizeIdentity(senderResolvido,senderAlt,sender)
  g.touchStat(from,key,pushname,{plays:1,wins:1,points:15});g.economyReward(from,g.economyKey(senderResolvido,senderAlt,sender),pushname,80)
  g.deleteSession(from,'imagemquiz');await reagir('🏁').catch(()=>{})
  return reply(`🏁 Correto! Era *${s.state.name}*. +15 pontos.`)
 }
 return reply('❌ Não é esse país.')
}}
