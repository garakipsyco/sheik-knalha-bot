'use strict'
const g=require('../../database/games.js')
module.exports={name:'corrida',category:'games',description:'Corrida multiplayer simulada',aliases:['race'],
async execute({columbina,from,info,args=[],reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),cmd=String(args[0]||'').toLowerCase();let s=g.getSession(from,'corrida')
 if(!s||cmd==='novo'){s=g.setSession(from,'corrida',{phase:'lobby',players:[]});return reply('🏁 Corrida criada! Use *!corrida entrar*. Depois *!corrida iniciar*.')}
 const st=s.state
 if(cmd==='entrar'){if(st.phase!=='lobby')return reply('❌ A corrida já começou.');if(!st.players.some(p=>p.key===key))st.players.push({key,jid:sender,name:pushname,pos:0});g.setSession(from,'corrida',st);return reply(`🏎️ ${pushname} entrou. Pilotos: ${st.players.length}`)}
 if(cmd==='iniciar'){
  if(st.players.length<2)return reply('❗ Precisa de 2+ pilotos.')
  st.phase='race'
  const sent=await columbina.sendMessage(from,{text:'🏁 *CORRIDA INICIANDO...*'},{quoted:info})
  for(let round=1;round<=5;round++){
   for(const p of st.players)p.pos+=g.randomInt(8,22)
   const rank=[...st.players].sort((a,b)=>b.pos-a.pos)
   const text=['🏁 *CORRIDA*',`Rodada ${round}/5`,'',...rank.map((p,i)=>`${i+1}. ${p.name} — ${p.pos}m`)].join('\n')
   await new Promise(r=>setTimeout(r,700))
   await columbina.sendMessage(from,{text,edit:sent.key}).catch(()=>{})
  }
  const rank=[...st.players].sort((a,b)=>b.pos-a.pos),w=rank[0];g.touchStat(from,w.key,w.name,{plays:1,wins:1,points:20});g.deleteSession(from,'corrida')
  return columbina.sendMessage(from,{text:`🏆 *${w.name} venceu a corrida!*`},{quoted:info})
 }
 if(cmd==='parar'){g.deleteSession(from,'corrida');return reply('🛑 Corrida cancelada.')}
 return reply(`🏁 Pilotos: ${st.players.map(p=>p.name).join(', ')||'nenhum'}`)
}}
