'use strict'
const eco=require('../../database/economia.js')
module.exports={name:'depositar',description:'Move dinheiro entre carteira e banco',category:'rpg',aliases:['sacar'],
async execute({command,args=[],from,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ A economia funciona por grupo.')
 const key=eco.normalizeIdentity(senderResolvido,senderAlt,sender),a=eco.ensureAccount(from,key,pushname)
 const dep=String(command).toLowerCase()==='depositar',raw=String(args[0]||'').toLowerCase(),disp=dep?a.wallet:a.bank
 const valor=(raw==='tudo'||raw==='all')?disp:Number(raw)
 if(!Number.isFinite(valor)||valor<=0)return reply(`❌ Use: !${command} 500 ou !${command} tudo`)
 const u=dep?eco.deposit(from,key,valor):eco.withdraw(from,key,valor)
 if(!u)return reply(`❌ Saldo insuficiente para ${dep?'depositar':'sacar'} esse valor.`)
 await reagir('✅').catch(()=>{})
 return reply(`✅ ${dep?'Depósito':'Saque'} de *${eco.fmt(valor)}* concluído.\n💵 Carteira: *${eco.fmt(u.wallet)}*\n🏦 Banco: *${eco.fmt(u.bank)}*`)
}}
