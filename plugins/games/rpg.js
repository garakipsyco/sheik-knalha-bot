'use strict'
const g=require('../../database/games.js')
const CLASSES={guerreiro:{hp:140,atk:16,def:8},mago:{hp:95,atk:22,def:4},arqueiro:{hp:110,atk:19,def:5},paladino:{hp:130,atk:14,def:10}}
module.exports={name:'rpg',category:'games',description:'RPG persistente por grupo',aliases:['aventura'],
async execute({from,args=[],reply,reagir,isGroup,sender,senderAlt,senderResolvido,pushname}){
 if(!isGroup)return reply('❌ Apenas em grupos.')
 const key=g.normalizeIdentity(senderResolvido,senderAlt,sender),cmd=String(args[0]||'perfil').toLowerCase();let p=g.getRpg(from,key,pushname)
 if(cmd==='classe'){
  const c=String(args[1]||'').toLowerCase(),base=CLASSES[c];if(!base)return reply('❗ Classes: guerreiro, mago, arqueiro, paladino.')
  p=g.updateRpg(from,key,{class:c[0].toUpperCase()+c.slice(1),max_hp:base.hp,hp:base.hp,atk:base.atk,def:base.def});return reply(`🧙 Classe definida: *${p.class}*.`)
 }
 if(cmd==='treinar'){
  const cd=g.cooldownLeft(from,key,'rpg_train');if(cd)return reply(`⏳ Treine novamente em ${g.formatSeconds(cd)}.`)
  const gain=g.randomInt(18,35),newXp=p.xp+gain,newLevel=Math.floor(newXp/120)+1,up=newLevel>p.level
  p=g.updateRpg(from,key,{xp:newXp,level:newLevel,atk:p.atk+(up?2:0),def:p.def+(up?1:0),max_hp:p.max_hp+(up?10:0),hp:Math.min(p.max_hp+(up?10:0),p.hp+(up?10:0))});g.setCooldown(from,key,'rpg_train',900)
  return reply(`🏋️ +${gain} XP.${up?` 🎉 Subiu para nível ${newLevel}!`:''}`)
 }
 if(cmd==='cacada'||cmd==='caçar'||cmd==='cacar'){
  const cd=g.cooldownLeft(from,key,'rpg_hunt');if(cd)return reply(`⏳ Nova caçada em ${g.formatSeconds(cd)}.`)
  const enemyLvl=Math.max(1,p.level+g.randomInt(-1,2)),enemyHp=50+enemyLvl*18,enemyAtk=8+enemyLvl*4,playerDamage=Math.max(5,p.atk+g.randomInt(0,12)),enemyDamage=Math.max(1,enemyAtk-Math.floor(p.def/2))
  const turns=Math.ceil(enemyHp/playerDamage),taken=Math.max(0,(turns-1)*enemyDamage)
  g.setCooldown(from,key,'rpg_hunt',600)
  if(taken>=p.hp){p=g.updateRpg(from,key,{hp:Math.max(1,Math.floor(p.max_hp*.35)),losses:p.losses+1});return reply(`💀 Você foi derrotado por um monstro nível ${enemyLvl}. Recuperou-se com ${p.hp} HP.`)}
  const xp=g.randomInt(30,55)+enemyLvl*5,gold=g.randomInt(40,90)+enemyLvl*15,newXp=p.xp+xp,newLvl=Math.floor(newXp/120)+1,up=newLvl>p.level
  p=g.updateRpg(from,key,{hp:p.hp-taken,xp:newXp,gold:p.gold+gold,level:newLvl,wins:p.wins+1,atk:p.atk+(up?2:0),def:p.def+(up?1:0),max_hp:p.max_hp+(up?10:0)})
  return reply(`⚔️ Vitória na caçada!\n⭐ +${xp} XP • 🪙 +${gold} ouro\n❤️ HP: ${p.hp}/${p.max_hp}${up?`\n🎉 Nível ${newLvl}!`:''}`)
 }
 if(cmd==='curar'){if(p.gold<30)return reply('❌ Precisa de 30 ouro.');p=g.updateRpg(from,key,{gold:p.gold-30,hp:p.max_hp});return reply('❤️ HP restaurado por 30 ouro.')}
 return reply(`╔━◈『 *RPG* 』◈\n┃ 👤 ${p.display_name}\n┃ 🧙 Classe » ${p.class}\n┃ 📈 Nível » ${p.level}\n┃ ⭐ XP » ${p.xp}\n┃ ❤️ HP » ${p.hp}/${p.max_hp}\n┃ ⚔️ ATK » ${p.atk} • 🛡️ DEF » ${p.def}\n┃ 🪙 Ouro » ${p.gold}\n┃ 🏆 Vitórias » ${p.wins}\n┃\n┃ !rpg classe guerreiro|mago|arqueiro|paladino\n┃ !rpg treinar • !rpg cacada • !rpg curar\n┗━◈`)
}}
