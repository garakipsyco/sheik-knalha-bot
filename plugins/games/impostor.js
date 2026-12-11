'use strict'
const g=require('../../database/games.js')
const WORDS=['pizza','minecraft','praia','dragão','whatsapp','cinema','samurai','computador','naruto','futebol']
module.exports={name:'impostor',category:'games',description:'Jogo social do impostor',aliases:['imposter'],
async execute({columbina,from,info,args=[],reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),cmd=String(args[0]||'').toLowerCase()
 let s=g.getSession(from,'impostor')
 if(!s||cmd==='novo'){
  s=g.setSession(from,'impostor',{phase:'lobby',players:[],votes:{}})
  return reply('🕵️ *IMPOSTOR*\n\nLobby criado.\nUse *!impostor entrar*.\nCom 3+ jogadores: *!impostor iniciar*.')
 }
 const st=s.state
 if(cmd==='entrar'){
  if(st.phase!=='lobby')return reply('❌ A partida já começou.')
  if(!st.players.some(p=>p.key===key))st.players.push({key,jid:sender,name:pushname})
  g.setSession(from,'impostor',st);return reply(`✅ ${pushname} entrou. Jogadores: ${st.players.length}`)
 }
 if(cmd==='iniciar'){
  if(st.phase!=='lobby')return reply('❌ Já iniciou.')
  if(st.players.length<3)return reply('❗ Precisa de pelo menos 3 jogadores.')
  st.phase='vote';st.word=g.pick(WORDS);st.impostor=g.pick(st.players).key;st.votes={}
  g.setSession(from,'impostor',st)
  for(const p of st.players){
   const text=p.key===st.impostor?'🕵️ Você é o *IMPOSTOR*. Descubra a palavra pelas pistas.':`🔐 Palavra secreta: *${st.word}*`
   await columbina.sendMessage(p.jid,{text:`🎭 *IMPOSTOR*\n\n${text}\n\nVolte ao grupo e dê uma pista sem revelar demais.`}).catch(()=>{})
  }
  return reply('🎭 Papéis enviados no PV. Cada jogador deve dar uma pista. Depois use *!impostor votar @membro*.')
 }
 if(cmd==='votar'){
  if(st.phase!=='vote')return reply('❌ A votação não está disponível.')
  const target=g.mentionFromInfo(info);if(!target)return reply('❗ Marque alguém.')
  const targetP=st.players.find(p=>p.jid===target);if(!targetP)return reply('❌ Esse membro não está na partida.')
  if(!st.players.some(p=>p.key===key))return reply('❌ Você não está na partida.')
  st.votes[key]=targetP.key;g.setSession(from,'impostor',st)
  const count=Object.keys(st.votes).length
  if(count<st.players.length)return reply(`🗳️ Voto registrado (${count}/${st.players.length}).`)
  const tally={};Object.values(st.votes).forEach(v=>tally[v]=(tally[v]||0)+1)
  const max=Math.max(...Object.values(tally)),tops=Object.keys(tally).filter(k=>tally[k]===max)
  if(tops.length>1){st.votes={};g.setSession(from,'impostor',st);return reply('🤝 Empate na votação. Votem novamente.')}
  const accused=tops[0],acc=st.players.find(p=>p.key===accused),imp=st.players.find(p=>p.key===st.impostor)
  if(accused===st.impostor){
   for(const p of st.players.filter(p=>p.key!==st.impostor))g.touchStat(from,p.key,p.name,{plays:1,wins:1,points:20})
   g.deleteSession(from,'impostor');return reply(`🏆 O grupo acertou! *${imp.name}* era o impostor.\n🔐 Palavra: *${st.word}*`)
  }
  g.touchStat(from,imp.key,imp.name,{plays:1,wins:1,points:30});g.deleteSession(from,'impostor')
  return reply(`😈 O impostor venceu! Vocês eliminaram *${acc.name}*, mas o impostor era *${imp.name}*.\n🔐 Palavra: *${st.word}*`)
 }
 if(cmd==='parar'){g.deleteSession(from,'impostor');return reply('🛑 Partida encerrada.')}
 return reply(`🎭 Fase: ${st.phase}\nJogadores: ${st.players.map(p=>p.name).join(', ')||'nenhum'}`)
}}
