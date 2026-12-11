module.exports = {
  name: 'ping',
  description: 'Verifica se o bot está online',
  category: 'cmds-aleatorios',
  aliases: ['alive', 'vivo', 'bot'],
  async execute({ columbina, from, info, reply, reagir, config }) {
    const start = Date.now()
    await reagir('🏓')
    const latency = Date.now() - start
    const uptime = process.uptime()
    const h = Math.floor(uptime / 3600)
    const m = Math.floor((uptime % 3600) / 60)
    const s = Math.floor(uptime % 60)
    reply([
      `╔━◈『 *${config.NomeDoBot || 'Sheik Knalha'}* 』◈`,
      `┃`,
      `┃ 𝄞 *Status  »* Online ✅`,
      `┃ 𝄞 *Latência »* ~${latency}ms`,
      `┃ 𝄞 *Uptime  »* ${h}h ${m}m ${s}s`,
      `┗━◈`,
    ].join('\n'))
  }
}
