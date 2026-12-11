'use strict'
const eco=require('../../database/economia.js')
module.exports={name:'pagar',description:'Transfere dinheiro virtual para outro membro',category:'rpg',aliases:['pix','transferir'],
async execute({columbina,from,info,args=[],reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname,groupMembers=[]}){
 if(!isGroup)return reply('❌ A economia funciona por grupo.')
 const c=info?.message?.extendedTextMessage?.contextInfo,target=c?.mentionedJid?.[0]||c?.participant
 if(!target)return reply('❗ Use: !pagar @membro 500')
 const valor=Number(args.find(x=>/^\d+$/.test(x)));if(!Number.isFinite(valor)||valor<=0)return reply('❌ Informe um valor válido.')
 const me=eco.normalizeIdentity(senderResolvido,senderAlt,sender);eco.ensureAccount(from,me,pushname)
 const m=groupMembers.find(x=>[x.id,x.jid,x.lid,x.phoneNumber,x.pn].filter(Boolean).includes(target))
 const tk=eco.normalizeIdentity(m?.phoneNumber,m?.pn,m?.jid,m?.id,m?.lid,target);eco.ensureAccount(from,tk,m?.notify||target.split('@')[0])
 const r=eco.transfer(from,me,tk,valor);if(r.error==='self')return reply('❌ Você não pode pagar a si mesmo.');if(r.error==='funds')return reply('❌ Saldo insuficiente na carteira.');if(r.error)return reply('❌ Não foi possível concluir a transferência.')
 await reagir('💸').catch(()=>{})
 return columbina.sendMessage(from,{text:`💸 Transferência concluída!\n\n@${sender.split('@')[0]} enviou *${eco.fmt(valor)}* para @${target.split('@')[0]}.`,mentions:[sender,target]},{quoted:info})
}}
