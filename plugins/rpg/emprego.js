'use strict'
const eco=require('../../database/economia.js')

module.exports={
 name:'emprego',
 description:'Escolhe ou troca sua profissão',
 category:'rpg',
 aliases:['empregar','contratar'],

 async execute({from,q,reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
  if(!isGroup)return reply('❌ A economia funciona por grupo.')

  const escolha=String(q||'').trim()
  if(!escolha)return reply('❗ Use: *!emprego programador*\nVeja as opções em *!trabalhos*.')

  const key=eco.normalizeIdentity(senderResolvido,senderAlt,sender)
  eco.ensureAccount(from,key,pushname)
  const r=eco.setJob(from,key,escolha)

  if(r.error==='job')return reply('❌ Profissão não encontrada. Use *!trabalhos* para consultar as vagas.')
  if(r.error==='level')return reply(`🔒 *${r.job.name}* exige nível ${r.requiredLevel}.\nSeu nível atual: ${r.currentLevel}.`)
  if(r.error==='same')return reply(`💼 Você já trabalha como *${r.job.name}*.`)
  if(r.error==='cooldown')return reply(`⏳ Você trocou de emprego recentemente. Aguarde *${eco.timeLeft(r.remaining)}*.`)
  if(r.error)return reply('❌ Não foi possível assumir esse emprego.')

  await reagir('🤝').catch(()=>{})

  return reply([
   '╔━◈『 *CONTRATAÇÃO* 』◈','┃',
   `┃ ${r.job.emoji} *Profissão »* ${r.job.name}`,
   `┃ 🪪 *Cargo inicial »* ${r.job.ranks[0]}`,
   `┃ 💵 *Salário base »* ${eco.fmt(r.job.salary[0])}–${eco.fmt(r.job.salary[1])}`,
   '┃',
   '┃ ✅ Contratação concluída.',
   '┃ Use *!trabalhar* para iniciar seu turno.',
   '┗━◈'
  ].join('\n'))
 }
}
