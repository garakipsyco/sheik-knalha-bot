'use strict'
module.exports={
 name:'economia',description:'Exibe os comandos da economia virtual',category:'rpg',aliases:['menubanco','economy'],
 async execute({reply}){
  return reply([
   '╔━◈『 *ECONOMIA DO GRUPO* 』◈','┃',
   '┃ 💼 *CARREIRA*',
   '┃ 𝄞 !trabalhos [página]',
   '┃ 𝄞 !emprego <profissão>',
   '┃ 𝄞 !trabalhar',
   '┃ 𝄞 !carreira',
   '┃ 𝄞 !demissao',
   '┃ 𝄞 !rankcarreira',
   '┃',
   '┃ 🏦 *FINANÇAS*',
   '┃ 𝄞 !banco',
   '┃ 𝄞 !perfil @membro',
   '┃ 𝄞 !depositar 500|tudo',
   '┃ 𝄞 !sacar 500|tudo',
   '┃ 𝄞 !pagar @membro 500',
   '┃ 𝄞 !extrato',
   '┃',
   '┃ 🎲 *RISCO & RANKING*',
   '┃ 𝄞 !roubar @membro',
   '┃ 𝄞 !ricos',
   '┃',
   '┃ Cada grupo possui sua própria economia.',
   '┗━◈'
  ].join('\n'))
 }
}
