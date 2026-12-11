'use strict'
const eco=require('../../database/economia.js')
module.exports={
 name:'banco',description:'Consulta sua conta e saldo virtual',category:'rpg',aliases:['saldo','carteira'],
 async execute({from,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
  if(!isGroup)return reply('❌ A economia funciona por grupo.')
  const key=eco.normalizeIdentity(senderResolvido,senderAlt,sender)
  const a=eco.ensureAccount(from,key,pushname)
  await reagir('🏦').catch(()=>{})
  return reply([
   '╔━◈『 *BANCO GARAKI* 』◈','┃',
   `┃ 👤 *Conta »* ${a.display_name||'Usuário'}`,
   `┃ 💵 *Carteira »* ${eco.fmt(a.wallet)}`,
   `┃ 🏦 *Banco »* ${eco.fmt(a.bank)}`,
   `┃ 💰 *Patrimônio »* ${eco.fmt(a.wallet+a.bank)}`,
   '┃',
   `┃ 💼 *Profissão »* ${a.job}`,
   a.job_id?`┃ 🪪 *Cargo »* ${eco.careerRankName(a)}`:null,
   `┃ 📈 *Nível geral »* ${eco.playerLevel(a)}`,
   '┃',
   '┃ 𝄞 !trabalhos • !emprego',
   '┃ 𝄞 !carreira • !trabalhar',
   '┃ 𝄞 !depositar • !sacar',
   '┃ 𝄞 !pagar • !roubar',
   '┃ 𝄞 !extrato',
   '┗━◈'
  ].filter(Boolean).join('\n'))
 }
}
