'use strict'
module.exports={
 name:'games',
 category:'games',
 description:'Exibe a central de jogos do bot',
 aliases:['jogos','menugames'],
 async execute({reply}){
  return reply([
   '╔━◈『 *CENTRAL DE JOGOS* 』◈','┃',
   '┃ 🧠 !akinator',
   '┃ 🪢 !forca',
   '┃ ❓ !quiz',
   '┃ 🖼️ !imagemquiz',
   '┃ ⚔️ !batalha @user',
   '┃ 🎡 !roleta',
   '┃ 🕵️ !impostor',
   '┃ 🌙 !detetive',
   '┃ ✊ !ppt @user',
   '┃ ❌⭕ !velha @user',
   '┃ 🔀 !anagrama',
   '┃ 🎭 !queme',
   '┃ ⚔️ !duelo @user',
   '┃ 👹 !boss',
   '┃ 🧙 !rpg',
   '┃ 🏁 !corrida',
   '┃ 🏕️ !sobreviva',
   '┃ 📝 !adedonha',
   '┃ 🔎 !casos',
   '┃',
   '┃ 🏆 !gamerank',
   '┗━◈'
  ].join('\n'))
 }
}
