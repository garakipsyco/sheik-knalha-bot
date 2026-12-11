'use strict'
const g=require('../../database/games.js')
const CASES=[
 {title:'O Relógio Parado',story:'Um empresário foi encontrado morto no escritório às 22h. O relógio quebrado marcava 21h15. A secretária disse ter ido embora às 21h, o segurança às 22h30 e o sócio afirmou estar em uma videochamada desde 20h.',clues:['A câmera do corredor ficou sem energia entre 21h05 e 21h25.','O notebook do sócio não registrou videochamada naquele período.','A secretária passou a catraca de saída às 21h02.'],culprit:['socio','sócio'],answer:'O sócio mentiu sobre a videochamada e aproveitou a queda das câmeras.'},
 {title:'A Taça Envenenada',story:'Durante um jantar, apenas uma pessoa passou mal após beber vinho. A garrafa era compartilhada por todos.',clues:['A vítima usou uma taça que já estava na mesa antes dos convidados chegarem.','O vinho da garrafa não continha veneno.','O anfitrião organizou pessoalmente os lugares.'],culprit:['anfitriao','anfitrião'],answer:'O veneno estava na taça da vítima, colocada pelo anfitrião.'}
]
module.exports={name:'casos',category:'games',description:'Mistérios investigativos para o grupo',aliases:['misterio','crime'],
async execute({from,args=[],q,reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const cmd=String(args[0]||'').toLowerCase();let s=g.getSession(from,'casos')
 if(!s||cmd==='novo'){const c=g.pick(CASES),st={case:c,clue:0};g.setSession(from,'casos',st);return reply(`🕵️ *CASO: ${c.title}*\n\n${c.story}\n\nUse *!casos pista* ou *!casos acusar <suspeito>*.`)}
 const st=s.state
 if(cmd==='pista'){if(st.clue>=st.case.clues.length)return reply('🔎 Todas as pistas já foram reveladas.');const clue=st.case.clues[st.clue++];g.setSession(from,'casos',st);return reply(`🔎 *Pista ${st.clue}:* ${clue}`)}
 if(cmd==='acusar'){
  const ans=args.slice(1).join(' ').trim().toLowerCase();if(!ans)return reply('❗ Use: !casos acusar suspeito')
  if(st.case.culprit.includes(ans)){const key=g.normalizeIdentity(senderResolvido,senderAlt,sender);g.touchStat(from,key,pushname,{plays:1,wins:1,points:25});g.deleteSession(from,'casos');return reply(`🏆 *Caso resolvido por ${pushname}!*\n\n${st.case.answer}`)}
  return reply('❌ Acusação incorreta. Continue investigando.')
 }
 if(cmd==='parar'){g.deleteSession(from,'casos');return reply('🛑 Caso encerrado.')}
 return reply(`🕵️ Caso em andamento: *${st.case.title}*`)
}}
