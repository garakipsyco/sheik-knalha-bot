'use strict'
const g=require('../../database/games.js')
module.exports={name:'detetive',category:'games',description:'Mafia/Detetive com papéis secretos',aliases:['mafia','cidadedorme'],
async execute({columbina,from,info,args=[],reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),cmd=String(args[0]||'').toLowerCase()
 let s=g.getSession(from,'detetive')
 if(!s||cmd==='novo'){s=g.setSession(from,'detetive',{phase:'lobby',players:[],alive:[],roles:{},actions:{}});return reply('🌙 *DETETIVE*\nUse *!detetive entrar*. Com 4+ jogadores: *!detetive iniciar*.')}
 const st=s.state
 if(cmd==='entrar'){if(st.phase!=='lobby')return reply('❌ Já começou.');if(!st.players.some(p=>p.key===key))st.players.push({key,jid:sender,name:pushname});g.setSession(from,'detetive',st);return reply(`✅ Entrou. Jogadores: ${st.players.length}`)}
 if(cmd==='iniciar'){
  if(st.players.length<4)return reply('❗ Precisa de 4+ jogadores.')
  const shuffled=[...st.players].sort(()=>Math.random()-.5),roles={}
  roles[shuffled[0].key]='assassino';roles[shuffled[1].key]='detetive';roles[shuffled[2].key]='medico';for(const p of shuffled.slice(3))roles[p.key]='cidadao'
  st.roles=roles;st.alive=st.players.map(p=>p.key);st.phase='night';st.actions={}
  g.setSession(from,'detetive',st)
  for(const p of st.players)await columbina.sendMessage(p.jid,{text:`🌙 *DETETIVE*\n\nSeu papel: *${roles[p.key].toUpperCase()}*`}).catch(()=>{})
  return reply('🌙 A cidade dorme. Papéis enviados no PV.\n\nAssassino: *!detetive matar @user*\nMédico: *!detetive salvar @user*\nDetetive: *!detetive investigar @user*\nDepois: *!detetive amanhecer*')
 }
 if(cmd==='matar'||cmd==='salvar'||cmd==='investigar'){
  if(st.phase!=='night')return reply('❌ Não estamos na noite.')
  const role=st.roles[key],need=cmd==='matar'?'assassino':cmd==='salvar'?'medico':'detetive'
  if(role!==need)return reply('❌ Seu papel não pode fazer essa ação.')
  const target=g.mentionFromInfo(info),tp=st.players.find(p=>p.jid===target);if(!tp||!st.alive.includes(tp.key))return reply('❌ Alvo inválido.')
  st.actions[cmd]=tp.key;g.setSession(from,'detetive',st)
  if(cmd==='investigar')return columbina.sendMessage(sender,{text:`🔎 Resultado: *${st.roles[tp.key]==='assassino'?'SUSPEITO/ASSASSINO':'NÃO É O ASSASSINO'}*`}).then(()=>reply('🔎 Investigação enviada no PV.')).catch(()=>reply('❌ Não consegui enviar no PV.'))
  return reply('✅ Ação registrada em segredo.')
 }
 if(cmd==='amanhecer'){
  if(st.phase!=='night')return reply('❌ Já amanheceu.')
  const victim=st.actions.matar,saved=st.actions.salvar
  let text='☀️ *AMANHECEU!*\n\n'
  if(victim&&victim!==saved){st.alive=st.alive.filter(x=>x!==victim);text+=`💀 ${st.players.find(p=>p.key===victim)?.name} foi eliminado durante a noite.`}
  else text+='🛡️ Ninguém morreu esta noite.'
  const killer=Object.keys(st.roles).find(k=>st.roles[k]==='assassino')
  if(!st.alive.includes(killer)){g.deleteSession(from,'detetive');return reply(text+'\n\n🏆 A cidade venceu!')}
  if(st.alive.filter(k=>k!==killer).length<=1){g.deleteSession(from,'detetive');return reply(text+'\n\n😈 O assassino venceu!')}
  st.phase='vote';st.actions={};g.setSession(from,'detetive',st)
  return reply(text+'\n\n🗳️ Agora use *!detetive votar @user*.')
 }
 if(cmd==='votar'){
  if(st.phase!=='vote'||!st.alive.includes(key))return reply('❌ Você não pode votar agora.')
  const target=g.mentionFromInfo(info),tp=st.players.find(p=>p.jid===target);if(!tp||!st.alive.includes(tp.key))return reply('❌ Alvo inválido.')
  st.actions.votes=st.actions.votes||{};st.actions.votes[key]=tp.key
  const alive=st.alive.length;if(Object.keys(st.actions.votes).length<alive){g.setSession(from,'detetive',st);return reply(`🗳️ Voto registrado (${Object.keys(st.actions.votes).length}/${alive}).`)}
  const tally={};Object.values(st.actions.votes).forEach(v=>tally[v]=(tally[v]||0)+1);const max=Math.max(...Object.values(tally)),tops=Object.keys(tally).filter(k=>tally[k]===max)
  if(tops.length===1){const out=tops[0];st.alive=st.alive.filter(x=>x!==out);const role=st.roles[out],name=st.players.find(p=>p.key===out)?.name;if(role==='assassino'){g.deleteSession(from,'detetive');return reply(`🏆 ${name} era o assassino. A cidade venceu!`)}}
  st.phase='night';st.actions={};g.setSession(from,'detetive',st);return reply('🌙 A votação terminou. A cidade dorme novamente.')
 }
 if(cmd==='parar'){g.deleteSession(from,'detetive');return reply('🛑 Partida encerrada.')}
 return reply(`🌙 Fase: ${st.phase} • vivos: ${st.alive.length||st.players.length}`)
}}
