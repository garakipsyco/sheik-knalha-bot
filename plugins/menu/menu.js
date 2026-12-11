'use strict'

// ─────────────────────────────────────────────────────────────────────────────
// plugins/menu/menu.js — Sheik Knalha
// Menu principal no estilo interativo (nativeFlowMessage / @systemzero/baileys)
//
// Assinatura compatível com o index.js da Sheik Knalha:
//   execute({ sock, from, info, prefix, config, commandManager, ... })
// ─────────────────────────────────────────────────────────────────────────────

const fs   = require('fs')
const path = require('path')

// ── Formata uptime ─────────────────────────────────────────────────────────
function formatRuntime(seconds) {
  const s = Math.floor(seconds)
  const m = Math.floor(s / 60)
  const h = Math.floor(m / 60)
  const d = Math.floor(h / 24)
  if (d > 0) return `${d}d ${h % 24}h ${m % 60}m ${s % 60}s`
  if (h > 0) return `${h}h ${m % 60}m ${s % 60}s`
  if (m > 0) return `${m}m ${s % 60}s`
  return `${s}s`
}

// ── Categorias de comandos ──────────────────────────────────────────────────
const CATEGORIAS_MENU = [
  { id: 'cat_downloads',   titulo: '➩★ Downloads',          desc: 'Baixe conteúdos',                folder: 'downloads'       },
  { id: 'cat_efeitos',     titulo: '➩★ Efeitos',             desc: 'Efeitos, imagens e stickers',     folder: 'efeitos'         },
  { id: 'cat_midias',      titulo: '➩★ Mídias / Áudios',     desc: 'Ferramentas de mídia',            folder: 'midias'          },
  { id: 'cat_resenha',     titulo: '➩★ Resenha / Sugestões', desc: 'Diversão e envio de sugestões',   folder: 'resenha'         },
  { id: 'cat_aleatorios',  titulo: '➩★ Aleatórios',          desc: 'Comandos aleatórios',             folder: 'cmds-aleatorios' },
  { id: 'cat_ia',          titulo: '➩★ Inteligência IA',     desc: 'Recursos de inteligência',        folder: 'inteligencia-ia' },
  { id: 'cat_rpg',         titulo: '➩★ RPG / Economia',      desc: 'Banco, carreira, perfil e RPG',    folder: 'rpg'             },
  { id: 'cat_games',       titulo: '➩★ Games',               desc: 'Jogos multiplayer para grupos',   folder: 'games'           },
  { id: 'cat_premium',     titulo: '➩★ Premium',             desc: 'Recursos premium',                folder: 'premium'         },
  { id: 'cat_admin',       titulo: '➩★ Administrativo',      desc: 'Administração do grupo',          folder: 'admin'           },
  { id: 'cat_dono',        titulo: '➩★ Dono',                desc: 'Comandos exclusivos do dono',     folder: 'dono'            },
]

const MINI_GAMES = [
  { id: 'game_games', titulo: '🎮 Games',    desc: 'Todos os jogos do grupo',      folder: 'games' },
  { id: 'game_rpg',   titulo: '⚔️ RPG',      desc: 'RPG e aventuras persistentes', folder: 'rpg'   },
]

const BANNER_PATH = path.resolve(__dirname, '../../arte/banner.png')
const VIDEO_PATH  = path.resolve(__dirname, '../../arquivos/video/menu.mp4')

function getBannerPath() {
  try {
    if (fs.existsSync(BANNER_PATH)) return BANNER_PATH
  } catch {}
  return undefined
}

function getVideoBuffer() {
  try {
    if (fs.existsSync(VIDEO_PATH)) return fs.readFileSync(VIDEO_PATH)
  } catch {}
  return undefined
}

// ─────────────────────────────────────────────────────────────────────────────
// MENU PRINCIPAL
// Os botões "Menus de Comandos" e "Mini Games" usam single_select,
// que abre um picker nativo e retorna listResponseMessage.singleSelectReply
// — capturado com garantia pelo menuResponder.js sem depender de quick_reply.
// ─────────────────────────────────────────────────────────────────────────────
async function enviarMenuPrincipal({ sock, from, info, prefix, config, commandManager }) {
  const uptime    = formatRuntime(process.uptime())
  const totalCmds = commandManager ? commandManager.ObterTodosComandos().length : 0
  const nomeBot   = config.nomeBot   || 'Sheik Knalha'
  const nomeDono  = config.nomeDono  || 'Garaki'
  const prefixo   = prefix           || config.prefix || '!'
  const canal     = config.canal     || config.CANAL  || 'https://whatsapp.com/channel/0029VbDiZqsIXnloYWjIbM1l'
  const siteUrl   = config.site      || config.SITE   || 'https://garakigg.org/'
  const versao    = config.versao    || config.version || 'V1'
  const status    = config.status    || 'Free User'
  const footer    = config.footer    || `© ${nomeBot}`
  const videoBuffer = getVideoBuffer()

  const titulo = [
    `╔━◈『 *${nomeBot}* 』◈`,
    `┃`,
    `┃ 𝄞 *Creator »* ${nomeDono}`,
    `┃ 𝄞 *Bot     »* ${nomeBot}`,
    `┃ 𝄞 *Versão  »* ${versao}`,
    `┃ 𝄞 *Status  »* ${status}`,
    `┃ 𝄞 *Uptime  »* ${uptime}`,
    `┃ 𝄞 *Prefixo »* [ ${prefixo} ]`,
    `┃ 𝄞 *Cmds    »* ${totalCmds}`,
    `┃ 𝄞 *Games   »* !games`,
    `┃ 𝄞 *Economia»* !economia`,
    `┃ 𝄞 *Sugestão»* !sugestao`,
    `┗━◈`,
  ].join('\n')

  // Envia o vídeo primeiro com o texto do menu como legenda
  if (videoBuffer) {
    await sock.sendMessage(from, {
      video: videoBuffer,
      caption: titulo,
      mimetype: 'video/mp4',
      gifPlayback: true,
    }, { quoted: info })
  }

  // Rows para o single_select de "Menus de Comandos"
  const rowsCategorias = CATEGORIAS_MENU.map(cat => ({
    header:      cat.titulo.replace(/^[➩★\s]+/, ''),
    title:       `·+·≫ ${cat.titulo.replace(/^[➩★\s]+/, '')} ·+·`,
    description: `≤☆/ ${cat.desc} ≤☆/`,
    id:          cat.id,
  }))

  // Rows para o single_select de "Mini Games"
  const rowsGames = MINI_GAMES.map(g => ({
    header:      g.titulo.replace(/^[🎣⚔️\s]+/, ''),
    title:       `·+·≫ Menu de ${g.titulo.replace(/^[🎣⚔️\s]+/, '')} ·+·`,
    description: `≤☆/ ${g.desc} ≤☆/`,
    id:          g.id,
  }))

  const buttons = [
    {
      name: 'cta_url',
      buttonParamsJson: JSON.stringify({
        display_text: '✦ ≫· Canal Oficial ·≪ ✦',
        url: canal,
      }),
    },
    {
      // Abre picker nativo → resposta via listResponseMessage.singleSelectReply
      name: 'single_select',
      buttonParamsJson: JSON.stringify({
        title: '≡ -·˙ Menus de Comandos ˙·- ≡',
        sections: [{
          title: '📂 Categorias de Comandos',
          rows:  rowsCategorias,
        }],
      }),
    },
    {
      name: 'single_select',
      buttonParamsJson: JSON.stringify({
        title: '⚔️ =★ Mini Games',
        sections: [{
          title: '🎮 Games Disponíveis',
          rows:  rowsGames,
        }],
      }),
    },
    {
      name: 'cta_url',
      buttonParamsJson: JSON.stringify({
        display_text: '🌐 ✦ Site Oficial ✦',
        url: siteUrl,
      }),
    },
    {
      name: 'cta_copy',
      buttonParamsJson: JSON.stringify({
        display_text: `📋 ✦ Copiar Prefixo [ ${prefixo} ] ✦`,
        copy_code: prefixo,
      }),
    },
  ]

  await sock.sendMessage(from, {
    interactiveMessage: {
      title: videoBuffer ? '' : titulo,
      footer,
      nativeFlowMessage: {
        messageParamsJson: JSON.stringify({
          limited_time_offer: {
            text: `© ${nomeBot}`,
            url: canal,
            copy_code: `© ${nomeBot}`,
            expiration_time: Date.now() * 999,
          },
          bottom_sheet: {
            in_thread_buttons_limit: 1,
            divider_indices: [1, 2, 3, 4, 999],
            list_title: '✦ Selecione uma opção ✦',
            button_title: `≡ -· Abrir Opções ·- ≡`,
          },
          tap_target_configuration: {
            title: '◂ X ▸',
            description: '✦ Selecione uma opção abaixo ✦',
            canonical_url: canal,
            domain: siteUrl,
            button_index: 0,
          },
        }),
        buttons,
      },
    },
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// SUB-MENU: Comandos de uma categoria (enviado após seleção no single_select)
// ─────────────────────────────────────────────────────────────────────────────
async function enviarCmdsCategoria({ sock, from, info, prefix, config, commandManager }, catId) {
  const cat = CATEGORIAS_MENU.find(c => c.id === catId)
  if (!cat) return

  const prefixo   = prefix        || config.prefix || '!'
  const canal     = config.canal  || config.CANAL  || 'https://whatsapp.com/channel/0029VbDiZqsIXnloYWjIbM1l'
  const footer    = config.footer || `© ${config.nomeBot || 'Sheik Knalha'}`
  const thumbnail = getBannerPath()
  const cmds      = commandManager ? commandManager.ObterComandosPorCategoria(cat.folder) : []

  if (!cmds || cmds.length === 0) {
    return await sock.sendMessage(from, {
      text: `┌✦ ${cat.titulo}\n│ Nenhum comando disponível nesta categoria.\n└✦`,
    }, { quoted: info })
  }

  const linhas = cmds.map(c =>
    `┃ ${prefixo}${c.name}${c.description ? ` — ${c.description}` : ''}`
  ).join('\n')

  const titulo = `╔✦『 ${cat.titulo} 』✦\n${linhas}\n╚━◈`

  const copyButtons = cmds.slice(0, 5).map(c => ({
    name: 'cta_copy',
    buttonParamsJson: JSON.stringify({
      display_text: `${prefixo}${c.name}`,
      copy_code:    `${prefixo}${c.name}`,
    }),
  }))

  await sock.sendMessage(from, {
    interactiveMessage: {
      title: titulo,
      footer,
      thumbnail,
      nativeFlowMessage: {
        messageParamsJson: JSON.stringify({
          limited_time_offer: {
            text: `© ${config.nomeBot || 'Sheik Knalha'}`,
            url: canal,
            copy_code: `© ${config.nomeBot || 'Sheik Knalha'}`,
            expiration_time: Date.now() * 999,
          },
          bottom_sheet: {
            in_thread_buttons_limit: 1,
            divider_indices: [1, 999],
            list_title: `✦ ${cat.titulo} ✦`,
            button_title: '≡ -·˙ Ver Comandos ˙·- ≡',
          },
          tap_target_configuration: {
            title: '◂ X ▸',
            description: `✦ Toque para copiar um comando ✦`,
            canonical_url: canal,
            domain: canal,
            button_index: 0,
          },
        }),
        buttons: [
          { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: '✦ Canal Oficial ✦', url: canal }) },
          ...copyButtons,
        ],
      },
    },
  }, { quoted: info })
}

// ─────────────────────────────────────────────────────────────────────────────
// SUB-MENU: Mini Game selecionado
// ─────────────────────────────────────────────────────────────────────────────
async function enviarInfoGame({ sock, from, info, prefix, config, commandManager }, gameId) {
  const game = MINI_GAMES.find(g => g.id === gameId)
  if (!game) return

  const prefixo   = prefix        || config.prefix || '!'
  const canal     = config.canal  || config.CANAL  || 'https://whatsapp.com/channel/0029VbDiZqsIXnloYWjIbM1l'
  const footer    = config.footer || `© ${config.nomeBot || 'Sheik Knalha'}`
  const thumbnail = getBannerPath()
  const cmds      = commandManager ? commandManager.ObterComandosPorCategoria(game.folder) : []

  if (!cmds || cmds.length === 0) {
    return await sock.sendMessage(from, {
      text: `┌✦ ${game.titulo}\n│ Nenhum comando disponível neste game.\n└✦`,
    }, { quoted: info })
  }

  const linhas = cmds.map(c =>
    `┃ ${prefixo}${c.name}${c.description ? ` — ${c.description}` : ''}`
  ).join('\n')

  const titulo = `╔✦『 ${game.titulo} 』✦\n${linhas}\n╚━◈`

  const copyButtons = cmds.slice(0, 5).map(c => ({
    name: 'cta_copy',
    buttonParamsJson: JSON.stringify({
      display_text: `${prefixo}${c.name}`,
      copy_code:    `${prefixo}${c.name}`,
    }),
  }))

  await sock.sendMessage(from, {
    interactiveMessage: {
      title: titulo,
      footer,
      thumbnail,
      nativeFlowMessage: {
        messageParamsJson: JSON.stringify({
          limited_time_offer: {
            text: `© ${config.nomeBot || 'Sheik Knalha'}`,
            url: canal,
            copy_code: `© ${config.nomeBot || 'Sheik Knalha'}`,
            expiration_time: Date.now() * 999,
          },
          bottom_sheet: {
            in_thread_buttons_limit: 1,
            divider_indices: [1, 999],
            list_title: `✦ ${game.titulo} ✦`,
            button_title: '≡ -·˙ Ver Comandos ˙·- ≡',
          },
          tap_target_configuration: {
            title: '◂ X ▸',
            description: `✦ Toque para copiar um comando ✦`,
            canonical_url: canal,
            domain: canal,
            button_index: 0,
          },
        }),
        buttons: [
          { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: '✦ Canal Oficial ✦', url: canal }) },
          ...copyButtons,
        ],
      },
    },
  }, { quoted: info })
}

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER DE RESPOSTAS INTERATIVAS (chamado pelo menuResponder.js)
// ─────────────────────────────────────────────────────────────────────────────
async function handleResponse(ctx, responseId) {
  let id = responseId
  if (typeof id === 'string' && id.startsWith('{')) {
    try { id = JSON.parse(id)?.id || id } catch {}
  }

  if (id && id.startsWith('cat_'))  return enviarCmdsCategoria(ctx, id)
  if (id && id.startsWith('game_')) return enviarInfoGame(ctx, id)
}

// ─────────────────────────────────────────────────────────────────────────────
// EXPORT
// ─────────────────────────────────────────────────────────────────────────────
module.exports = {
  name: 'menu',
  aliases: ['lmenu', 'ajuda', 'help'],
  description: 'Abre o menu principal do bot',
  category: 'menu',

  handleResponse,

  execute: async (ctx) => {
    await enviarMenuPrincipal(ctx)
  },
}
