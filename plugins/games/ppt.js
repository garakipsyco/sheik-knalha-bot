'use strict'
const g=require('../../database/games.js')
const beats={pedra:'tesoura',papel:'pedra',tesoura:'papel'}
module.exports={name:'ppt',category:'games',description:'Pedra, papel e tesoura com escolhas no PV',aliases:['jokenpo'],
async execute({columbina,from,info,args=[],reply,isGroup,sender,senderAlt,senderResolvido,pushname,groupMembers=[]}){
 const cmd=String(args[0]||'').toLowerCase()
 if(cmd==='escolher'){
  const c=String(args[1]||'').toUpperCase(),choice=String(args[2]||'').toLowerCase(),s=g.getSessionByCode('ppt',c)
  if(!s)return reply('❌ Duelo não encontrado.');if(!beats[choice])return reply('❌ Use pedra, papel ou tesoura.')
  const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),st=s.state
  if(![st.p1,st.p2].includes(key))return reply('❌ Você não participa desse duelo.')
  st.choices=st.choices||{};st.choices[key]=choice;g.setSession(s.chat_id,'ppt',st,s.code)
  if(!st.choices[st.p1]||!st.choices[st.p2])return reply('✅ Escolha registrada em segredo.')
  const a=st.choices[st.p1],b=st.choices[st.p2];let text
  if(a===b)text='🤝 Empate!'
  else{const winner=beats[a]===b?st.p1:st.p2,wjid=winner===st.p1?st.p1jid:st.p2jid;text=`🏆 @${wjid.split('@')[0]} venceu!`;g.touchStat(s.chat_id,winner,winner===st.p1?st.p1name:st.p2name,{plays:1,wins:1,points:15})}
  await columbina.sendMessage(s.chat_id,{text:`✊✋✌️ *PPT*\n\n${st.p1name}: ${a}\n${st.p2name}: ${b}\n\n${text}`,mentions:[st.p1jid,st.p2jid]})
  g.deleteSession(s.chat_id,'ppt');return reply('✅ Resultado enviado ao grupo.')
 }
 if(!isGroup)return reply('❗ No PV use: !ppt escolher CODIGO pedra')
 const target=g.mentionFromInfo(info);if(!target)return reply('❗ Use: !ppt @membro')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),m=g.findMember(groupMembers,target),tk=g.memberKey(m,target)
 const s=g.setSession(from,'ppt',{p1:key,p1jid:sender,p1name:pushname,p2:tk,p2jid:target,p2name:g.displayMember(m,target),choices:{}})
 const msg=`✊✋✌️ Você foi desafiado para PPT no grupo.\n\nEscolha no PV do bot:\n*!ppt escolher ${s.code} pedra*\n*!ppt escolher ${s.code} papel*\n*!ppt escolher ${s.code} tesoura*`
 await columbina.sendMessage(sender,{text:msg}).catch(()=>{});await columbina.sendMessage(target,{text:msg}).catch(()=>{})
 return reply(`✊✋✌️ Duelo criado. Código *${s.code}*. As escolhas devem ser enviadas no PV do bot.`)
}}
