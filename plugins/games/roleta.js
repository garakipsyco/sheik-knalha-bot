'use strict'
const g=require('../../database/games.js')
const CHALLENGES=['mande um áudio imitando um personagem','escolha alguém para responder uma pergunta','conte uma história vergonhosa','mande o último meme salvo','diga uma opinião impopular','escolha alguém para receber um elogio']
module.exports={name:'roleta',category:'games',description:'Roleta social de desafios',aliases:['girar'],
async execute({columbina,from,info,reply,isGroup,groupMembers=[]}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const members=groupMembers.filter(m=>m.id||m.jid||m.lid)
 if(!members.length)return reply('❌ Não consegui carregar os membros.')
 const m=g.pick(members),jid=m.id||m.jid||m.lid,name=g.displayMember(m,jid),challenge=g.pick(CHALLENGES)
 return columbina.sendMessage(from,{text:`🎡 *ROLETA*\n\n🎯 @${jid.split('@')[0]} foi escolhido!\n\n🔥 Desafio: ${challenge}.`,mentions:[jid]},{quoted:info})
}}
