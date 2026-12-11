'use strict'
const eco=require('../../database/economia.js')

function barra(percent,total=10){
 const n=Math.round((percent/100)*total)
 return '▰'.repeat(n)+'▱'.repeat(total-n)
}

module.exports={
 name:'carreira',
 description:'Exibe progresso, cargo e histórico profissional',
 category:'rpg',
 aliases:['profissao','curriculo'],

 async execute({from,reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
  if(!isGroup)return reply('❌ A economia funciona por grupo.')
  const key=eco.normalizeIdentity(senderResolvido,senderAlt,sender)
  const a=eco.ensureAccount(from,key,pushname)

  if(!a.job_id){
    return reply('💼 Você ainda não iniciou uma carreira.\nUse *!trabalhos* e depois *!emprego <profissão>*.')
  }

  const job=eco.jobById(a.job_id)
  const progress=eco.promotionProgress(a)
  const hist=eco.jobHistory(from,key,5)

  return reply([
   '╔━◈『 *CARREIRA PROFISSIONAL* 』◈','┃',
   `┃ ${job?.emoji||'💼'} *Profissão »* ${a.job}`,
   `┃ 🪪 *Cargo »* ${eco.careerRankName(a)}`,
   `┃ 📊 *Nível profissional »* ${a.job_level}/5`,
   progress.next
     ? `┃ 📚 *XP »* ${Number(a.job_xp).toLocaleString('pt-BR')} / ${Number(progress.next).toLocaleString('pt-BR')}`
     : `┃ 📚 *XP »* ${Number(a.job_xp).toLocaleString('pt-BR')}`,
   `┃ ${barra(progress.percent)} ${progress.percent}%`,
   progress.next
     ? `┃ 🎯 *Próximo cargo »* ${job.ranks[Math.min(a.job_level, job.ranks.length - 1)]}`
     : '┃ 🏆 *Cargo máximo alcançado*',
   '┃',
   `┃ 🧰 *Turnos nesta carreira »* ${a.job_worked}`,
   `┃ 💼 *Turnos totais »* ${a.worked_count}`,
   `┃ 💵 *Total recebido »* ${eco.fmt(a.total_earned)}`,
   '┃',
   hist.length?'┃ 📜 *Histórico recente:*':null,
   ...hist.map(h=>`┃ • ${h.event} — ${h.job_name}${h.rank?` (nível ${h.rank})`:''}`),
   '┗━◈'
  ].filter(Boolean).join('\n'))
 }
}
