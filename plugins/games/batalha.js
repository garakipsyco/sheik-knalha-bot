'use strict'
const g=require('../../database/games.js')
module.exports={name:'batalha',category:'games',description:'Batalha PvP por turnos',aliases:['battle'],
async execute({columbina,from,info,args=[],reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname,groupMembers=[]}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),cmd=String(args[0]||'').toLowerCase()
 let s=g.getSession(from,'batalha')
 if(!s){
  const target=g.mentionFromInfo(info);if(!target)return reply('❗ Use: !batalha @membro')
  const m=g.findMember(groupMembers,target),tk=g.memberKey(m,target)
  if(tk===key)return reply('❌ Escolha outro jogador.')
  s=g.setSession(from,'batalha',{p1:key,p1jid:sender,p1name:pushname,p2:tk,p2jid:target,p2name:g.displayMember(m,target),hp:{[key]:100,[tk]:100},defend:null,turn:key,accepted:false})
  return columbina.sendMessage(from,{text:`⚔️ @${target.split('@')[0]}, ${pushname} te desafiou.\nUse *!batalha aceitar*.`,mentions:[target]},{quoted:info})
 }
 const st=s.state
 if(cmd==='parar'){g.deleteSession(from,'batalha');return reply('🛑 Batalha encerrada.')}
 if(cmd==='aceitar'&&!st.accepted){
  if(key!==st.p2)return reply('❌ Só o desafiado pode aceitar.')
  st.accepted=true;g.setSession(from,'batalha',st)
  return reply(`⚔️ Batalha iniciada!\n\n${st.p1name}: ❤️100\n${st.p2name}: ❤️100\n\nUse *!batalha atacar*, *!batalha defender* ou *!batalha item*.`)
 }
 if(!st.accepted)return reply('⏳ Aguardando o desafiado aceitar.')
 if(![st.p1,st.p2].includes(key))return reply('❌ Você não participa da batalha.')
 if(key!==st.turn)return reply('⏳ Aguarde sua vez.')
 const foe=key===st.p1?st.p2:st.p1,foeName=key===st.p1?st.p2name:st.p1name
 let msg=''
 if(cmd==='defender'){st.defend=key;msg='🛡️ Você entrou em postura defensiva.'}
 else if(cmd==='item'){const heal=g.randomInt(12,25);st.hp[key]=Math.min(100,st.hp[key]+heal);msg=`🧪 Você recuperou ${heal} HP.`}
 else if(cmd==='atacar'){
  let dmg=g.randomInt(12,25);const crit=g.randomInt(1,100)<=15;if(crit)dmg=Math.round(dmg*1.7)
  if(st.defend===foe){dmg=Math.ceil(dmg*.45);st.defend=null}
  st.hp[foe]=Math.max(0,st.hp[foe]-dmg);msg=`⚔️ Você causou ${dmg} de dano${crit?' CRÍTICO':''} em ${foeName}.`
 }else return reply('❗ Use: !batalha atacar | defender | item')
 if(st.hp[foe]<=0){
  g.touchStat(from,key,pushname,{plays:1,wins:1,points:30});g.economyReward(from,g.economyKey(senderResolvido,senderAlt,sender),pushname,180)
  g.deleteSession(from,'batalha');await reagir('🏆').catch(()=>{})
  return reply(`🏆 *${pushname} venceu a batalha!*\n${msg}\n\n+30 pts + G$ 180`)
 }
 st.turn=foe;g.setSession(from,'batalha',st)
 return columbina.sendMessage(from,{text:`${msg}\n\n❤️ ${st.p1name}: ${st.hp[st.p1]}\n❤️ ${st.p2name}: ${st.hp[st.p2]}\n\n🎮 Vez de @${(st.turn===st.p1?st.p1jid:st.p2jid).split('@')[0]}`,mentions:[st.p1jid,st.p2jid]},{quoted:info})
}}
