const { topActivity } = require('../../database/db.js')
const os = require('os')

function uptime() {
  const s = Math.floor(process.uptime())
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${h}h ${m}m ${sec}s`
}

module.exports = {
  name: 'relatorio',
  description: 'Relatório do sistema',
  category: 'dono',
  aliases: ['status', 'report'],
  async execute({ reply, isDono }) {
    if (!isDono()) return reply('❌ Apenas o dono!')
    const memUsed  = Math.round(process.memoryUsage().rss / 1024 / 1024)
    const memTotal = Math.round(os.totalmem() / 1024 / 1024)
    reply([
      `╔━◈『 *RELATÓRIO DO BOT* 』◈`,
      `┃`,
      `┃ 𝄞 *Uptime     »* ${uptime()}`,
      `┃ 𝄞 *RAM usada  »* ${memUsed}MB / ${memTotal}MB`,
      `┃ 𝄞 *Plataforma »* ${os.platform()} ${os.arch()}`,
      `┃ 𝄞 *Node.js    »* ${process.version}`,
      `┗━◈`,
    ].join('\n'))
  }
}
