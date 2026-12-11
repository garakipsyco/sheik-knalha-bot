'use strict'
const eco=require('../../database/economia.js')

module.exports={
 name:'demissao',
 description:'Sai do emprego atual',
 category:'rpg',
 aliases:['demitir','pedirdemissao'],

 async execute({from,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
  if(!isGroup)return reply('❌ A economia funciona por grupo.')
  const key=eco.normalizeIdentity(senderResolvido,senderAlt,sender)
  eco.ensureAccount(from,key,pushname)
  const r=eco.quitJob(from,key)
  if(r.error==='unemployed')return reply('💼 Você já está desempregado.')
  if(r.error)return reply('❌ Não foi possível encerrar o emprego.')

  await reagir('📄').catch(()=>{})
  return reply(`📄 Você pediu demissão de *${r.job?.name||'seu emprego'}*.\nSeu saldo e XP geral foram preservados.`)
 }
}
