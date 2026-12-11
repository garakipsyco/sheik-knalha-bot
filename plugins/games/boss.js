'use strict'
const g=require('../../database/games.js')
const BOSSES=[['Madara',12000,180],['Dragão Ancestral',15000,220],['Rei Demônio',18000,260],['Titã de Ferro',20000,300]]
module.exports={name:'boss',category:'games',description:'Boss cooperativo de grupo',aliases:['raidboss'],
async execute({from,args=[],reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),cmd=String(args[0]||'').toLowerCase()
 let s=g.getSession(from,'boss')
 if(!s||cmd==='novo'){
  const [name,hp,reward]=g.pick(BOSSES),st={name,maxHp:hp,hp,reward,damage:{},heals:{}}
  g.setSession(from,'boss',st);return reply(`👹 *${name} APARECEU!*\n\n❤️ ${hp.toLocaleString('pt-BR')} / ${hp.toLocaleString('pt-BR')} HP\n\nUse *!boss atacar*, *!boss habilidade* ou *!boss curar*.`)
 }
 const st=s.state
 if(cmd==='status'||!cmd)return reply(`👹 ${st.name}\n❤️ ${st.hp.toLocaleString('pt-BR')} / ${st.maxHp.toLocaleString('pt-BR')}\nDano total do grupo: ${(st.maxHp-st.hp).toLocaleString('pt-BR')}`)
 const cd=g.cooldownLeft(from,key,'boss');if(cd>0)return reply(`⏳ Aguarde ${g.formatSeconds(cd)}.`)
 let damage=0
 if(cmd==='atacar')damage=g.randomInt(120,260)
 else if(cmd==='habilidade'){damage=g.randomInt(220,520);if(g.randomInt(1,100)<=25)damage*=2}
 else if(cmd==='curar'){const heal=g.randomInt(60,160);st.heals[key]=(st.heals[key]||0)+heal;g.setCooldown(from,key,'boss',20);g.setSession(from,'boss',st);return reply(`💚 ${pushname} contribuiu com ${heal} de suporte para o grupo.`)}
 else return reply('❗ Use: !boss atacar | habilidade | curar | status')
 st.hp=Math.max(0,st.hp-damage);st.damage[key]=(st.damage[key]||0)+damage;g.setCooldown(from,key,'boss',15)
 if(st.hp<=0){
  const ranking=Object.entries(st.damage).sort((a,b)=>b[1]-a[1]);for(const [k,d] of ranking)g.touchStat(from,k,'',{plays:1,wins:1,points:Math.max(5,Math.round(d/st.maxHp*100))})
  g.economyReward(from,g.economyKey(senderResolvido,senderAlt,sender),pushname,st.reward);g.deleteSession(from,'boss')
  return reply(`🏆 *${st.name} FOI DERROTADO!*\n\n⚔️ Golpe final: ${damage}\n💰 ${pushname} recebeu G$ ${st.reward} pelo golpe final.`)
 }
 g.setSession(from,'boss',st);await reagir('⚔️').catch(()=>{})
 return reply(`⚔️ ${pushname} causou *${damage}*!\n👹 ${st.name}: ❤️ ${st.hp.toLocaleString('pt-BR')} / ${st.maxHp.toLocaleString('pt-BR')}`)
}}
