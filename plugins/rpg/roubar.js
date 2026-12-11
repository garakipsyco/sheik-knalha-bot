'use strict'
const eco=require('../../database/economia.js')
module.exports={name:'roubar',description:'Tenta roubar dinheiro virtual da carteira de um membro',category:'rpg',aliases:['assaltar'],
async execute({columbina,from,info,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname,groupMembers=[]}){
 if(!isGroup)return reply('❌ A economia funciona por grupo.')
 const c=info?.message?.extendedTextMessage?.contextInfo,target=c?.mentionedJid?.[0]||c?.participant
 if(!target)return reply('❗ Use: !roubar @membro')
 const me=eco.normalizeIdentity(senderResolvido,senderAlt,sender);eco.ensureAccount(from,me,pushname)
 const m=groupMembers.find(x=>[x.id,x.jid,x.lid,x.phoneNumber,x.pn].filter(Boolean).includes(target))
 const tk=eco.normalizeIdentity(m?.phoneNumber,m?.pn,m?.jid,m?.id,m?.lid,target);eco.ensureAccount(from,tk,m?.notify||target.split('@')[0])
 const r=eco.rob(from,me,tk)
 if(r.error==='self')return reply('❌ Você não pode roubar a si mesmo.')
 if(r.error==='cooldown')return reply(`⏳ Espere *${eco.timeLeft(r.remaining)}* para tentar outro roubo.`)
 if(r.error==='poor')return reply('😶 Esse membro está com pouco dinheiro na carteira. Não vale o risco.')
 if(r.success){await reagir('🥷').catch(()=>{});return columbina.sendMessage(from,{text:`🥷 *ROUBO BEM-SUCEDIDO!*\n\nVocê roubou *${eco.fmt(r.amount)}* de @${target.split('@')[0]}.\n💵 Sua carteira: *${eco.fmt(r.thief.wallet)}*`,mentions:[target]},{quoted:info})}
 await reagir('🚨').catch(()=>{});return columbina.sendMessage(from,{text:`🚨 *VOCÊ FOI PEGO!*\n\nA tentativa contra @${target.split('@')[0]} falhou e você pagou *${eco.fmt(r.amount)}* de multa.`,mentions:[target]},{quoted:info})
}}
