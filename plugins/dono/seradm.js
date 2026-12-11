'use strict'
module.exports={
 name:'seradm',description:'Promove o dono a administrador do grupo',category:'dono',
 aliases:['viraradm','meadm'],needBotAdmin:true,
 async execute({columbina,from,info,reply,reagir,isGroup,isBotAdm,isDono,sender,groupMembers=[]}){
  if(!isGroup)return reply('❌ Esse comando só pode ser usado em grupos!')
  const dono=typeof isDono==='function'?Boolean(isDono()):Boolean(isDono)
  if(!dono)return reply('❌ Apenas o dono do bot pode usar este comando!')
  if(!isBotAdm)return reply('❌ O bot precisa ser administrador para promover você.')

  const num=v=>String(v||'').split('@')[0].split(':')[0].replace(/\D/g,'')
  const ids=m=>[m?.id,m?.jid,m?.lid,m?.phoneNumber,m?.pn].filter(Boolean)
  const raw=String(sender||''), n=num(raw)

  const membro=groupMembers.find(m=>ids(m).some(id=>{
   if(String(id)===raw)return true
   if(String(id).endsWith('@lid')||raw.endsWith('@lid'))return false
   return Boolean(n&&num(id)===n)
  }))

  const alvo=membro?.id||membro?.jid||membro?.phoneNumber||membro?.pn||membro?.lid||raw
  if(!alvo)return reply('❌ Não consegui identificar sua conta no grupo.')
  if(membro?.admin==='admin'||membro?.admin==='superadmin')return reply('👑 Você já é administrador deste grupo.')

  await reagir?.('⏳').catch(()=>{})
  try{
   const resultado=await columbina.groupParticipantsUpdate(from,[alvo],'promote')
   if(Array.isArray(resultado)&&resultado.some(x=>Number(x?.status)>=400))throw new Error('O WhatsApp recusou a promoção.')
   await reagir?.('👑').catch(()=>{})
   return columbina.sendMessage(from,{
    text:['╔━◈『 *DONO PROMOVIDO* 』◈','┃',`┃ 👑 *@${num(alvo)||String(alvo).split('@')[0]}*`,'┃ 𝄞 *Cargo »* Administrador','┃ 𝄞 *Status »* Promoção concluída','┃','┗━◈'].join('\n'),
    mentions:[alvo]
   },{quoted:info})
  }catch(e){
   await reagir?.('❌').catch(()=>{})
   return reply(`❌ Não consegui promover você.\n\nMotivo: ${e.message}`)
  }
 }
}
