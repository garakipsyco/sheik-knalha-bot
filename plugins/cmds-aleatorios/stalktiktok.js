'use strict'

const { fetchJson, fetchBuffer } = require('../../arquivos/js/exports.js')

module.exports = {
  name: 'stalktiktok',
  aliases: ['ttstalk', 'tiktokstalk', 'tksearch'],
  description: 'Consulta informações de um perfil do TikTok',
  category: 'cmds-aleatorios',

  async execute (ctx) {
    const { sock, from, info, args, prefix } = ctx

    const usuario = (args[0] || '').replace(/^@/, '').trim()
    if (!usuario) {
      return sock.sendMessage(from, {
        text: `Informe o usuário do TikTok.\nExemplo: ${prefix}stalktiktok wenderlimax`
      }, { quoted: info })
    }

    await sock.sendMessage(from, { react: { text: '🔍', key: info.key } })

    let data
    try {
      data = await fetchJson(`https://zone.api.br/api/tiktok/stalk?user=${encodeURIComponent(usuario)}`)
    } catch (e) {
      await sock.sendMessage(from, { react: { text: '❌', key: info.key } })
      return sock.sendMessage(from, {
        text: 'Não consegui buscar o perfil. Tenta de novo em instantes.'
      }, { quoted: info })
    }

    if (!data || !data.status) {
      await sock.sendMessage(from, { react: { text: '❌', key: info.key } })
      return sock.sendMessage(from, {
        text: `Perfil @${usuario} não encontrado ou a API não retornou dados.`
      }, { quoted: info })
    }

    const stats = data.estatisticas || {}
    const ultima = data.ultima_publicacao

    const linhas = [
      `TikTok — @${data.username}`,
      `Nome: ${data.nickname || '-'}`,
      data.bio ? `Bio: ${data.bio}` : null,
      `Verificado: ${data.verificado || 'Não'}   Privado: ${data.privado || 'Não'}`,
      '',
      `Vídeos: ${stats.videos ?? '-'}`,
      `Seguidores: ${stats.seguidores ?? '-'}`,
      `Seguindo: ${stats.seguindo ?? '-'}`,
      `Likes: ${stats.likes ?? '-'}`,
      '',
      ultima
        ? `Último vídeo: ${ultima.descricao || '-'}\n${ultima.link}`
        : null,
      '',
      data.link
    ].filter(l => l !== null).join('\n')

    // Tenta enviar com foto do perfil; se falhar, envia só o texto
    try {
      const avatarBuffer = await fetchBuffer(data.avatar)
      await sock.sendMessage(from, {
        image: avatarBuffer,
        caption: linhas
      }, { quoted: info })
    } catch {
      await sock.sendMessage(from, { text: linhas }, { quoted: info })
    }

    await sock.sendMessage(from, { react: { text: '✅', key: info.key } })
  }
}
