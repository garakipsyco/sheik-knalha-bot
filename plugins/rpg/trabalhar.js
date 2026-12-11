'use strict'
const eco=require('../../database/economia.js')

module.exports={
 name:'trabalhar',
 description:'Executa um turno na profissão atual',
 category:'rpg',
 aliases:['trabalho','work'],

 async execute({from,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
  if(!isGroup)return reply('❌ A economia funciona por grupo.')

  const key=eco.normalizeIdentity(senderResolvido,senderAlt,sender)
  eco.ensureAccount(from,key,pushname)

  const r=eco.work(from,key)

  if(r.error==='unemployed'){
    return reply('💼 Você está desempregado.\n\nUse *!trabalhos* para ver as vagas e *!emprego <profissão>* para começar uma carreira.')
  }

  if(r.error==='cooldown'){
    return reply(`⏳ Seu próximo turno estará disponível em *${eco.timeLeft(r.remaining)}*.`)
  }

  if(r.error){
    return reply('❌ Não foi possível concluir o turno.')
  }

  await reagir(r.promoted?'🎉':'💼').catch(()=>{})

  const linhas=[
   '╔━◈『 *TURNO CONCLUÍDO* 』◈','┃',
   `┃ ${r.job.emoji} *Profissão »* ${r.job.name}`,
   `┃ 🪪 *Cargo »* ${r.newRankName}`,
   `┃ 💵 *Pagamento »* ${eco.fmt(r.earned)}`,
   `┃ ⭐ *XP geral »* +${r.xpGain}`,
   `┃ 📚 *XP profissional »* +${r.jobXpGain}`,
   r.event?`┃ 🎲 *Evento »* ${r.event.text}`:null,
   r.promoted?`┃ 🎉 *PROMOÇÃO »* ${r.newRankName}`:null,
   '┃',
   `┃ 💰 *Carteira »* ${eco.fmt(r.account.wallet)}`,
   '┗━◈'
  ].filter(Boolean)

  return reply(linhas.join('\n'))
 }
}
