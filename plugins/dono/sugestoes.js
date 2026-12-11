'use strict'
const {getSuggestion,listSuggestions,updateSuggestion}=require('../../database/sugestoes.js')
const icon=s=>({pending:'🟡',approved:'🟢',rejected:'🔴',done:'✅'})[s]||'⚪'
module.exports={
 name:'sugestoes',description:'Gerencia sugestões recebidas',category:'dono',
 aliases:['sugestaoaprovar','sugestaorecusar','sugestaoconcluir'],
 async execute({command,args=[],reply,reagir,isDono}){
  const dono=typeof isDono==='function'?Boolean(isDono()):Boolean(isDono)
  if(!dono)return reply('❌ Apenas o dono do bot pode usar este comando.')
  const cmd=String(command||'sugestoes').toLowerCase()
  if(cmd==='sugestoes'){
   const f=['all','pending','approved','rejected','done'].includes(String(args[0]||'pending').toLowerCase())?String(args[0]||'pending').toLowerCase():'pending'
   const rows=listSuggestions(f,20)
   if(!rows.length)return reply('📭 Nenhuma sugestão encontrada.')
   return reply(['╔━◈『 *SUGESTÕES* 』◈','┃',...rows.map(r=>`┃ ${icon(r.status)} #${r.id} • ${r.user_name||r.user_id}\n┃    ${r.text.slice(0,100)}${r.text.length>100?'…':''}`),'┗━◈'].join('\n'))
  }
  const id=Number(args[0]); if(!id||!getSuggestion(id))return reply('❌ ID de sugestão não encontrado.')
  const note=args.slice(1).join(' ').trim()
  const status=cmd==='sugestaoaprovar'?'approved':cmd==='sugestaorecusar'?'rejected':cmd==='sugestaoconcluir'?'done':null
  if(!status)return reply('❌ Ação inválida.')
  const r=updateSuggestion(id,status,note); await reagir('✅').catch(()=>{})
  return reply([`╔━◈『 *SUGESTÃO ATUALIZADA* 』◈`,`┃`,`┃ 💡 *ID »* #${r.id}`,`┃ 📍 *Status »* ${icon(r.status)} ${r.status}`,note?`┃ 📝 *Nota »* ${note}`:null,'┗━◈'].filter(Boolean).join('\n'))
 }
}
