'use strict'
const g=require('../../database/games.js')
const boardText=b=>`${b[0]||'1'} | ${b[1]||'2'} | ${b[2]||'3'}\n─────────\n${b[3]||'4'} | ${b[4]||'5'} | ${b[5]||'6'}\n─────────\n${b[6]||'7'} | ${b[7]||'8'} | ${b[8]||'9'}`
const won=b=>[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(x=>b[x[0]]&&b[x[0]]===b[x[1]]&&b[x[1]]===b[x[2]])
module.exports={name:'velha',category:'games',description:'Jogo da velha PvP',aliases:['jogodavelha'],
async execute({columbina,from,info,args=[],reply,isGroup,sender,senderAlt,senderResolvido,pushname,groupMembers=[]}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),target=g.mentionFromInfo(info),cmd=String(args[0]||'').toLowerCase()
 let s=g.getSession(from,'velha')
 if(!s){
  if(!target)return reply('❗ Use: !velha @membro')
  const m=g.findMember(groupMembers,target),tk=g.memberKey(m,target)
  if(tk===key)return reply('❌ Escolha outro jogador.')
  s=g.setSession(from,'velha',{p1:key,p1jid:sender,p1name:pushname,p2:tk,p2jid:target,p2name:g.displayMember(m,target),board:Array(9).fill(''),turn:key,accepted:false})
  return columbina.sendMessage(from,{text:`❌⭕ @${target.split('@')[0]}, ${pushname} te desafiou.\nUse *!velha aceitar*.`,mentions:[target]},{quoted:info})
 }
 const st=s.state
 if(cmd==='aceitar'&&!st.accepted){if(key!==st.p2)return reply('❌ Só o desafiado pode aceitar.');st.accepted=true;g.setSession(from,'velha',st)}
 else if(cmd==='parar'){g.deleteSession(from,'velha');return reply('🛑 Jogo encerrado.')}
 else if(st.accepted){
  const n=Number(args[0]);if(!Number.isInteger(n)||n<1||n>9)return reply(`❌ Escolha uma casa 1-9.\n\n${boardText(st.board)}`)
  if(key!==st.turn)return reply('⏳ Não é sua vez.')
  if(st.board[n-1])return reply('❌ Casa ocupada.')
  const mark=key===st.p1?'❌':'⭕';st.board[n-1]=mark
  if(won(st.board)){g.touchStat(from,key,pushname,{plays:1,wins:1,points:25});g.deleteSession(from,'velha');return reply(`🏆 ${pushname} venceu!\n\n${boardText(st.board)}`)}
  if(st.board.every(Boolean)){g.deleteSession(from,'velha');return reply(`🤝 Empate!\n\n${boardText(st.board)}`)}
  st.turn=key===st.p1?st.p2:st.p1;g.setSession(from,'velha',st)
 }
 const who=st.turn===st.p1?st.p1jid:st.p2jid
 return columbina.sendMessage(from,{text:`❌⭕ *JOGO DA VELHA*\n\n${boardText(st.board)}\n\n🎮 Vez de @${who.split('@')[0]}`,mentions:[who]},{quoted:info})
}}
