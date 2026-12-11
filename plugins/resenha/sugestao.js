'use strict'
const {createSuggestion}=require('../../database/sugestoes.js')
function ownerJid(config={}){
 const raw=config.NumeroDoDono||config.DONO_JID||config.DONO||config.dono||''
 if(!raw)return ''
 if(String(raw).includes('@'))return String(raw)
 const n=String(raw).replace(/\D/g,'')
 return n?`${n}@s.whatsapp.net`:''
}
module.exports={
 name:'sugestao',description:'Envia uma sugestão para o desenvolvimento do bot',category:'resenha',aliases:['sugerir','sug'],
 async execute({columbina,from,q,prefix,reply,reagir,sender,senderAlt,senderResolvido,pushname,groupName,isGroup,config}){
  const texto=String(q||'').trim()
  if(texto.length<10)return reply(`❗ Escreva uma sugestão com pelo menos 10 caracteres.\n\nExemplo:\n${prefix}sugestao Adicionar sistema de banco e trabalhos virtuais nos grupos.`)
  if(texto.length>1500)return reply('❌ A sugestão pode ter no máximo 1500 caracteres.')
  const userId=senderResolvido||senderAlt||sender
  const r=createSuggestion({chatId:isGroup?from:'',groupName:isGroup?(groupName||'Grupo'):'PV',userId,userName:pushname||'Usuário',text:texto})
  await reagir('💡').catch(()=>{})
  await reply(`╔━◈『 *SUGESTÃO ENVIADA* 』◈\n┃\n┃ 💡 *ID »* #${r.id}\n┃ ✅ Sua sugestão foi registrada.\n┃ 📨 Ela foi encaminhada para análise.\n┃\n┗━◈`)
  const dono=ownerJid(config)
  if(dono)await columbina.sendMessage(dono,{text:[
   '╔━◈『 *NOVA SUGESTÃO* 』◈','┃',
   `┃ 💡 *ID »* #${r.id}`,`┃ 👤 *Autor »* ${pushname||'Usuário'}`,`┃ 🆔 *Usuário »* ${userId}`,
   `┃ 👥 *Origem »* ${isGroup?(groupName||from):'PV do bot'}`,'┃',`┃ 📝 *Sugestão:*`,`┃ ${texto}`,'┃',
   `┃ 𝄞 !sugestaoaprovar ${r.id}`,`┃ 𝄞 !sugestaorecusar ${r.id} motivo`,'┗━◈'
  ].join('\n')}).catch(()=>{})
 }
}
