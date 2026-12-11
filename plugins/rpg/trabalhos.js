'use strict'
const eco=require('../../database/economia.js')

module.exports={
 name:'trabalhos',
 description:'Lista profissões, salários e requisitos',
 category:'rpg',
 aliases:['empregos','vagas'],

 async execute({from,args=[],reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
  if(!isGroup)return reply('❌ A economia funciona por grupo.')

  const key=eco.normalizeIdentity(senderResolvido,senderAlt,sender)
  const conta=eco.ensureAccount(from,key,pushname)
  const lvl=eco.playerLevel(conta)

  const page=Math.max(1,Number(args[0])||1)
  const perPage=6
  const jobs=eco.jobAvailability(conta)
  const pages=Math.ceil(jobs.length/perPage)
  const current=Math.min(page,pages)
  const slice=jobs.slice((current-1)*perPage,current*perPage)

  const linhas=slice.flatMap(job=>[
    `┃ ${job.unlocked?'🟢':'🔒'} ${job.emoji} *${job.name}*`,
    `┃    ID: ${job.id} • Nível ${job.requiredLevel}+`,
    `┃    Salário base: ${eco.fmt(job.salary[0])}–${eco.fmt(job.salary[1])}`
  ])

  return reply([
   '╔━◈『 *MERCADO DE TRABALHO* 』◈','┃',
   `┃ 📈 Seu nível » ${lvl}`,
   `┃ 💼 Emprego atual » ${conta.job}`,
   `┃ 📄 Página » ${current}/${pages}`,'┃',
   ...linhas,'┃',
   '┃ Use: *!emprego <id>*',
   pages>1?`┃ Próxima: *!trabalhos ${Math.min(current+1,pages)}*`:null,
   '┗━◈'
  ].filter(Boolean).join('\n'))
 }
}
