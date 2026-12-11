'use strict'

const NOME_ARQUIVADO='『 𝓐𝓻𝓺𝓾𝓲𝓿𝓪𝓭𝓸 𝓫𝔂 』乂『𝓦𝓮𝓷𝓭𝓮𝓻』乂'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))

function msg(seg){
 return [
  '╔━◈『 *𝓐𝓡𝓠𝓤𝓘𝓥𝓐𝓜𝓔𝓝𝓣𝓞* 』◈',
  '┃',
  '┃ 📦 𝓔𝓼𝓽𝓮 𝓰𝓻𝓾𝓹𝓸 𝓮𝓼𝓽𝓪 𝓼𝓮𝓷𝓭𝓸 𝓪𝓻𝓺𝓾𝓲𝓿𝓪𝓭𝓸.',
  '┃',
  '┃ 🔒 𝓞 𝓰𝓻𝓾𝓹𝓸 𝓼𝓮𝓻𝓪 𝓯𝓮𝓬𝓱𝓪𝓭𝓸.',
  '┃ 👥 𝓞𝓼 𝓶𝓮𝓶𝓫𝓻𝓸𝓼 𝓼𝓮𝓻𝓪𝓸 𝓻𝓮𝓶𝓸𝓿𝓲𝓭𝓸𝓼.',
  '┃',
  `┃ ⏳ 𝓐𝓻𝓺𝓾𝓲𝓿𝓪𝓶𝓮𝓷𝓽𝓸 𝓮𝓶 ${seg}s...`,
  '┃',
  '┗━◈',
  NOME_ARQUIVADO
 ].join('\n')
}

module.exports={
 name:'arquivargp2',
 description:'Simula arquivamento sem fechar ou remover membros',
 category:'admin',
 aliases:['arquivarfake','fakearquivar'],
 needBotAdmin:true,

 async execute({columbina,from,info,reply,reagir,isGroup,isAdm,isBotAdm,isDono}){
  if(!isGroup)return reply('❌ Apenas em grupos!')
  const dono=typeof isDono==='function'?Boolean(isDono()):Boolean(isDono)
  if(!isAdm&&!dono)return reply('❌ Apenas administradores!')
  if(!isBotAdm)return reply('❌ Preciso ser admin para alterar o nome do grupo!')

  try{
   await reagir('📦')

   const metadata = await columbina.groupMetadata(from)
   const nomeOriginal = metadata?.subject || 'Grupo'

   await columbina.groupUpdateSubject(from,NOME_ARQUIVADO)
   const enviada=await columbina.sendMessage(from,{text:msg(20)},{quoted:info})

   for(const [seg,espera] of [[15,5000],[10,5000],[5,5000],[4,1000],[3,1000],[2,1000],[1,1000],[0,1000]]){
    await sleep(espera)
    try{
     await columbina.sendMessage(from,{text:msg(seg),edit:enviada.key})
    }catch{}
   }

   // Fake: não fecha grupo e não remove ninguém.
   await columbina.sendMessage(from, {
    text: 'ERA PEGADINHA GRAI 😂🤣'
   }, { quoted: info })

   // Restaura o nome original do grupo depois da pegadinha.
   await columbina.groupUpdateSubject(from, nomeOriginal)

   await reagir('😂').catch(()=>{})
  }catch(e){
   await reagir('❌').catch(()=>{})
   return reply(`❌ Erro ao simular arquivamento: ${e.message}`)
  }
 }
}
