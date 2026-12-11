'use strict'
const g=require('../../database/games.js')
const ACTIONS=['fugir','esconder','explorar','lutar']
module.exports={name:'sobreviva',category:'games',description:'Jogo multiplayer de sobrevivência por rodadas',aliases:['survival'],
async execute({from,args=[],reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),cmd=String(args[0]||'').toLowerCase();let s=g.getSession(from,'sobreviva')
 if(!s||cmd==='novo'){s=g.setSession(from,'sobreviva',{phase:'lobby',round:0,players:[],choices:{}});return reply('🏕️ *SOBREVIVA*\nUse *!sobreviva entrar*. Depois *!sobreviva iniciar*.')}
 const st=s.state
 if(cmd==='entrar'){if(st.phase!=='lobby')return reply('❌ Já começou.');if(!st.players.some(p=>p.key===key))st.players.push({key,jid:sender,name:pushname,alive:true,hp:3});g.setSession(from,'sobreviva',st);return reply(`✅ ${pushname} entrou. ${st.players.length} jogadores.`)}
 if(cmd==='iniciar'){if(st.players.length<2)return reply('❗ Precisa de 2+.');st.phase='round';st.round=1;st.choices={};g.setSession(from,'sobreviva',st);return reply(`🌲 *RODADA 1*\nUma ameaça se aproxima. Escolha:\n*!sobreviva fugir|esconder|explorar|lutar*`)}
 if(ACTIONS.includes(cmd)){
  const p=st.players.find(x=>x.key===key&&x.alive);if(!p)return reply('❌ Você não está vivo na partida.')
  st.choices[key]=cmd;g.setSession(from,'sobreviva',st);return reply('✅ Escolha registrada.')
 }
 if(cmd==='resolver'){
  const alive=st.players.filter(p=>p.alive);if(!alive.length)return reply('❌ Ninguém vivo.')
  const safe=g.pick(ACTIONS),lines=[`🌪️ A melhor ação era *${safe}*.`]
  for(const p of alive){const choice=st.choices[p.key];if(!choice||choice!==safe){if(g.randomInt(1,100)<=55)p.hp--;if(p.hp<=0){p.alive=false;lines.push(`💀 ${p.name} foi eliminado.`)}}else lines.push(`✅ ${p.name} passou ileso.`)}
  const left=st.players.filter(p=>p.alive)
  if(left.length<=1){if(left[0])g.touchStat(from,left[0].key,left[0].name,{plays:1,wins:1,points:30});g.deleteSession(from,'sobreviva');return reply(lines.join('\n')+`\n\n🏆 ${left[0]?.name||'Ninguém'} venceu!`)}
  st.round++;st.choices={};g.setSession(from,'sobreviva',st);return reply(lines.join('\n')+`\n\n🌲 Rodada ${st.round}: escolha novamente.`)
 }
 if(cmd==='parar'){g.deleteSession(from,'sobreviva');return reply('🛑 Partida encerrada.')}
 return reply(`🏕️ Fase: ${st.phase} • vivos: ${st.players.filter(p=>p.alive).length}`)
}}
