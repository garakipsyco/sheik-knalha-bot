'use strict'
const eco=require('../../database/economia.js')

const labels={
 work:'💼 Trabalho',deposit:'📥 Depósito',withdraw:'📤 Saque',
 transfer_out:'💸 Transferência enviada',transfer_in:'💰 Transferência recebida',
 rob_success:'🥷 Roubo',robbed:'🚨 Roubado',rob_fail:'🚓 Multa'
}

module.exports={
 name:'extrato',
 description:'Exibe as últimas movimentações econômicas',
 category:'rpg',
 aliases:['historico','movimentacoes'],

 async execute({from,args=[],reply,isGroup,sender,senderAlt,senderResolvido,pushname}){
  if(!isGroup)return reply('❌ A economia funciona por grupo.')
  const key=eco.normalizeIdentity(senderResolvido,senderAlt,sender)
  eco.ensureAccount(from,key,pushname)
  const rows=eco.statement(from,key,args[0]||10)
  if(!rows.length)return reply('📭 Nenhuma movimentação registrada.')

  return reply([
   '╔━◈『 *EXTRATO FINANCEIRO* 』◈','┃',
   ...rows.map(r=>`┃ ${labels[r.type]||r.type} • ${r.amount>=0?'+':''}${eco.fmt(r.amount)}`),
   '┗━◈'
  ].join('\n'))
 }
}
