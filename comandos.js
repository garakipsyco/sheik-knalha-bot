const fs = require('fs')
const path = require('path')
const { CyanLog, RedLog } = require('./arquivos/js/logger.js')
const { convertWhatsAppUser } = require('./arquivos/js/userManager.js')
const {
  checkRentalAccess,
  shouldSendBlockedNotice,
  blockedMessage,
  isRentalCommand,
  logRental
} = require('./database/aluguel.js')

class GerenciadorDeCmds {
  constructor() {
    this.commands = new Map()
    this.eventPlugins = []
    this.categories = ['admin', 'dono', 'cmds-aleatorios', 'resenha', 'downloads', 'efeitos', 'midias', 'inteligencia-ia', 'rpg', 'premium', 'menu', 'games']
    this._ResenhaAtiva = new Map()
    this.UsuariosPremium = new Set()
    this.prefixosGrupo = new Map()
    this.PremiumCmds = new Set()
    this.CarregarPremium()
    this.CarregarPrefixosGrupo()
    this.CarregarPremiumCmds()
  }

  // ===================== PREMIUM CMDS (comandos bloqueados p/ não-premium) =====================
  CarregarPremiumCmds() {
    try {
      const file = './arquivos/json/premium_cmds.json'
      if (fs.existsSync(file)) {
        const data = JSON.parse(fs.readFileSync(file))
        this.PremiumCmds = new Set((data.cmds || []).map(c => c.toLowerCase()))
        CyanLog(`✅ Comandos premium carregados: ${this.PremiumCmds.size}`)
      } else {
        fs.writeFileSync(file, JSON.stringify({ cmds: [] }, null, 2))
      }
    } catch { this.PremiumCmds = new Set() }
  }

  SalvarPremiumCmds() {
    try {
      fs.writeFileSync('./arquivos/json/premium_cmds.json', JSON.stringify({ cmds: Array.from(this.PremiumCmds) }, null, 2))
    } catch (e) { RedLog('Erro ao salvar premium_cmds: ' + e.message) }
  }

  addComandoPremium(nome) {
    const n = nome.toLowerCase()
    if (!this.PremiumCmds.has(n)) {
      this.PremiumCmds.add(n)
      this.SalvarPremiumCmds()
      return true
    }
    return false
  }

  removeComandoPremium(nome) {
    const n = nome.toLowerCase()
    if (this.PremiumCmds.has(n)) {
      this.PremiumCmds.delete(n)
      this.SalvarPremiumCmds()
      return true
    }
    return false
  }

  isComandoPremium(nome) {
    return this.PremiumCmds.has((nome || '').toLowerCase())
  }

  // Alias para compatibilidade com index.js
  isPremiumCmd(nome) {
    return this.isComandoPremium(nome)
  }

  listComandosPremium() {
    return Array.from(this.PremiumCmds)
  }

  // ===================== PREMIUM =====================
  CarregarPremium() {
    try {
      const file = './arquivos/json/premium.json'
      if (fs.existsSync(file)) {
        const data = JSON.parse(fs.readFileSync(file))
        this.UsuariosPremium = new Set(data.users || [])
        CyanLog(`✅ Premium carregado: ${this.UsuariosPremium.size} usuários`)
      } else {
        fs.writeFileSync(file, JSON.stringify({ users: [] }, null, 2))
      }
    } catch { this.UsuariosPremium = new Set() }
  }

  SalvarPremium() {
    try {
      fs.writeFileSync('./arquivos/json/premium.json', JSON.stringify({ users: Array.from(this.UsuariosPremium) }, null, 2))
    } catch (e) { RedLog('Erro ao salvar premium: ' + e.message) }
  }

  normalizar(userId) {
    if (!userId) return null

    const raw = String(userId).trim()
    if (!raw) return null

    if (raw.endsWith('@s.whatsapp.net')) return raw
    if (raw.endsWith('@lid')) return raw

    try {
      const conv = convertWhatsAppUser(raw, 'jid')
      if (
        conv &&
        typeof conv === 'string' &&
        (conv.endsWith('@s.whatsapp.net') || conv.endsWith('@lid'))
      ) {
        return conv
      }
    } catch {}

    const digits = raw.replace(/\D/g, '')
    if (!raw.includes('@') && digits.length >= 8) {
      return `${digits}@s.whatsapp.net`
    }

    return null
  }

  identidadesPremium(...values) {
    const out = new Set()

    const add = value => {
      if (!value) return

      if (Array.isArray(value)) {
        for (const item of value) add(item)
        return
      }

      if (typeof value === 'object') {
        add(value.id)
        add(value.jid)
        add(value.lid)
        add(value.phoneNumber)
        add(value.pn)
        add(value.participant)
        add(value.participantAlt)
        add(value.remoteJid)
        add(value.remoteJidAlt)
        return
      }

      const raw = String(value).trim()
      if (!raw) return

      out.add(raw)

      const normalized = this.normalizar(raw)
      if (normalized) out.add(normalized)

      // Para JID telefônico, também guarda uma chave estável pelo número.
      if (raw.endsWith('@s.whatsapp.net')) {
        const n = raw.split('@')[0].split(':')[0].replace(/\D/g, '')
        if (n) out.add(`pn:${n}`)
      }

      // LID é uma identidade própria. Nunca converte LID em número telefônico.
      if (raw.endsWith('@lid')) {
        const n = raw.split('@')[0].split(':')[0].replace(/\D/g, '')
        if (n) out.add(`lid:${n}`)
      }

      if (!raw.includes('@')) {
        const n = raw.replace(/\D/g, '')
        if (n) out.add(`pn:${n}`)
      }
    }

    for (const value of values) add(value)
    return [...out]
  }

  addPremium(userId) {
    const ids = this.identidadesPremium(userId)
    if (!ids.length) return false

    let added = false
    for (const id of ids) {
      if (!this.UsuariosPremium.has(id)) {
        this.UsuariosPremium.add(id)
        added = true
      }
    }

    if (added) this.SalvarPremium()
    return added
  }

  addPremiumMany(...values) {
    const ids = this.identidadesPremium(...values)
    if (!ids.length) return false

    let added = false
    for (const id of ids) {
      if (!this.UsuariosPremium.has(id)) {
        this.UsuariosPremium.add(id)
        added = true
      }
    }

    if (added) this.SalvarPremium()
    return added
  }

  removePremium(userId) {
    const ids = this.identidadesPremium(userId)
    if (!ids.length) return false

    let removed = false
    for (const id of ids) {
      if (this.UsuariosPremium.delete(id)) removed = true
    }

    if (removed) this.SalvarPremium()
    return removed
  }

  isPremium(...values) {
    const ids = this.identidadesPremium(...values)
    if (!ids.length) return false

    for (const id of ids) {
      if (this.UsuariosPremium.has(id)) return true
    }

    return false
  }

  listPremium() {
    return Array.from(this.UsuariosPremium)
  }

  // ===================== PREFIXOS =====================
  CarregarPrefixosGrupo() {
    try {
      const file = './arquivos/json/prefixos_grupo.json'
      if (fs.existsSync(file)) {
        const data = JSON.parse(fs.readFileSync(file))
        this.prefixosGrupo = new Map(Object.entries(data))
      }
    } catch { this.prefixosGrupo = new Map() }
  }

  SalvarPrefixosGrupo() {
    try {
      const obj = Object.fromEntries(this.prefixosGrupo)
      fs.writeFileSync('./arquivos/json/prefixos_grupo.json', JSON.stringify(obj, null, 2))
    } catch {}
  }

  setGroupPrefix(groupId, prefix) {
    this.prefixosGrupo.set(groupId, prefix)
    this.SalvarPrefixosGrupo()
  }

  getGroupPrefix(groupId, defaultPrefix = '!') {
    return this.prefixosGrupo.get(groupId) || defaultPrefix
  }

  // ===================== RESENHA =====================
  isResenhaAtiva(grupoId) {
    return this._ResenhaAtiva.get(grupoId) === true
  }

  DefinirResenhaAtiva(grupoId, ativa) {
    this._ResenhaAtiva.set(grupoId, ativa)
  }

  // ===================== PLUGINS =====================
  carregarPlugins() {
    this.commands.clear()
    this.eventPlugins = []
    let total = 0
    let totalEventos = 0

    const carregarDaPasta = (pluginDir, category) => {
      if (!fs.existsSync(pluginDir)) return
      const files = fs.readdirSync(pluginDir).filter(f => f.endsWith('.js'))
      for (const file of files) {
        const fullPath = path.join(pluginDir, file)
        try {
          delete require.cache[require.resolve(fullPath)]
          const plugin = require(fullPath)
          const ehComando = plugin && plugin.name && typeof plugin.execute === 'function'
          const eventosSuportados = ['onGroupParticipantsUpdate', 'onMessage']
          const ehPluginDeEvento = plugin && eventosSuportados.some(
            evento => typeof plugin[evento] === 'function'
          )

          if (ehComando) {
            plugin.category = plugin.category || category
            this.commands.set(plugin.name.toLowerCase(), plugin)
            if (Array.isArray(plugin.aliases)) {
              for (const alias of plugin.aliases) {
                this.commands.set(alias.toLowerCase(), { ...plugin, name: alias, isAlias: true, originalName: plugin.name })
              }
            }
            total++
          }

          if (ehPluginDeEvento) {
            plugin.category = plugin.category || category
            this.eventPlugins.push(plugin)
            totalEventos++
          }

          if (!ehComando && !ehPluginDeEvento) {
            RedLog(`Plugin inválido: ${file} — faltando comando ou evento suportado`)
          }
        } catch (e) {
          RedLog(`Erro ao carregar ${file}: ${e.message}`)
        }
      }
    }

    for (const cat of this.categories) {
      carregarDaPasta(path.join(__dirname, 'plugins', cat), cat)
    }

    CyanLog(`✅ Total de comandos carregados: ${total}`)
    CyanLog(`✅ Plugins de evento carregados: ${totalEventos}`)
  }

  async ExecutarEvento(nomeEvento, contexto) {
    for (const plugin of this.eventPlugins) {
      const handler = plugin?.[nomeEvento]
      if (typeof handler !== 'function') continue

      try {
        await handler(contexto)
      } catch (e) {
        RedLog(`Erro no evento ${nomeEvento} (${plugin.name || 'plugin'}): ${e.stack || e.message}`)
      }
    }
  }

  ObterComando(cmd) {
    const plugin = this.commands.get(cmd)
    if (!plugin) return undefined

    const nomeReal = (plugin.originalName || plugin.name || cmd).toLowerCase()
    const self = this

    // Um único wrapper centraliza aluguel + premium sem modificar cada plugin.
    return {
      ...plugin,
      execute: async (ctx) => {
        const sock = ctx?.sock || ctx?.columbina
        const from = ctx?.from
        const sender = ctx?.sender || from

        const premiumIdentities = [
          ctx?.sender,
          ctx?.senderAlt,
          ctx?.senderResolvido,
          ctx?.info?.key?.participant,
          ctx?.info?.key?.participantAlt,
          ctx?.info?.key?.remoteJid,
          ctx?.info?.key?.remoteJidAlt
        ].filter(Boolean)

        let dono = false
        try {
          dono = typeof ctx?.isDono === 'function'
            ? Boolean(ctx.isDono())
            : Boolean(ctx?.isDono)
        } catch {}

        // Dono nunca fica trancado para conseguir administrar/renovar.
        // O próprio sistema de aluguel também sempre continua acessível.
        if (ctx?.isGroup && !dono && !isRentalCommand(nomeReal)) {
          const access = checkRentalAccess(from)

          if (!access.allowed) {
            logRental(
              'command_blocked',
              access.rental || { chat_id: from, group_name: ctx?.groupName || '' },
              sender,
              `Comando ${nomeReal}; motivo ${access.reason}`
            )

            if (shouldSendBlockedNotice(from) && sock?.sendMessage) {
              await sock.sendMessage(from, {
                text: blockedMessage(access)
              }, { quoted: ctx?.info }).catch(() => {})
            }
            return
          }
        }

        if (
          (self.isComandoPremium(nomeReal) || self.isComandoPremium(String(cmd).toLowerCase())) &&
          !dono &&
          !self.isPremium(premiumIdentities)
        ) {
          return sock?.sendMessage(from, {
            text: 'Esse comando é exclusivo para usuários premium. Fale com o dono do bot para obter acesso.'
          }, { quoted: ctx?.info })
        }

        return plugin.execute(ctx)
      }
    }
  }

  ObterTodosComandos() {
    return Array.from(this.commands.values())
  }

  ObterComandosPorCategoria(category) {
    return this.ObterTodosComandos().filter(cmd => cmd.category === category && !cmd.isAlias)
  }
}

module.exports = GerenciadorDeCmds
