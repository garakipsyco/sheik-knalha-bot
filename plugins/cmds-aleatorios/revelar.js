const { attach, resolveQuoted, downloadMedia, pickSender } = require('../../arquivos/js/viewonce.js')

module.exports = {
  name: 'revelar',
  aliases: ['view', 'view2', 'show', 'show2', 'see', 'see2', 'revelar2'],
  description: 'Reenvia mídias de visualização única como mídia normal',
  category: 'cmds-aleatorios',

  async execute(args) {
    const { from, info, command } = args
    // seu handler pode chamar o socket de "sock" ou de "columbina"
    const sock = args.sock || args.columbina
    const send = (jid, content, opts) => sock.sendMessage(jid, content, opts)

    try {
      attach(sock) // garante o cache de visus únicas (não faz nada se já estiver ativo)

      const quoted = resolveQuoted(info)

      if (!quoted) {
        return send(from, {
          text: [
            '╔━◈『 *REVELAR* 』◈',
            '',
            '┃ Responda uma imagem, vídeo ou figurinha',
            '┃ de visualização única com !revelar',
            '┗━◈'
          ].join('\n')
        }, { quoted: info })
      }

      if (quoted.status === 'no-media') {
        return send(from, {
          text: '❌ Não encontrei uma imagem, vídeo ou figurinha nessa mensagem.'
        }, { quoted: info })
      }

      if (quoted.status === 'unavailable') {
        return send(from, {
          text: [
            '❌ Não consegui acessar essa mídia.',
            '',
            'O WhatsApp entrega a visualização única sem os dados de download quando ela é citada, ' +
              'então o bot só consegue revelar se estava online quando ela foi enviada ' +
              '(e se o WhatsApp entregou a mídia completa pra ele).'
          ].join('\n')
        }, { quoted: info })
      }

      const ctx = info.message?.extendedTextMessage?.contextInfo
        || Object.values(info.message || {}).find(v => v?.contextInfo)?.contextInfo
      const quotedSender = ctx?.participant
      const quotedSenderNumber = quotedSender?.split('@')[0] || 'desconhecido'
      const mentions = quotedSender ? [quotedSender] : []

      const target = String(command || '').endsWith('2') ? pickSender(info) : from
      const buffer = await downloadMedia(sock, quoted)
      const caption = quoted.media.caption || ''

      if (quoted.type === 'image') {
        return send(target, {
          image: buffer,
          caption: [
            '╔━◈『 *IMAGEM REVELADA* 』◈',
            '',
            `┃ *Original »* @${quotedSenderNumber}`,
            caption ? `┃ *Legenda »* ${caption}` : null,
            '┗━◈'
          ].filter(Boolean).join('\n'),
          mentions
        })
      }

      if (quoted.type === 'video') {
        return send(target, {
          video: buffer,
          caption: [
            '╔━◈『 *VÍDEO REVELADO* 』◈',
            '',
            `┃ *Original »* @${quotedSenderNumber}`,
            caption ? `┃ *Legenda »* ${caption}` : null,
            '┗━◈'
          ].filter(Boolean).join('\n'),
          mentions
        })
      }

      // figurinha
      await send(target, { sticker: buffer })
      return send(from, {
        text: [
          '╔━◈『 *FIGURINHA REVELADA* 』◈',
          '',
          `┃ *Original »* @${quotedSenderNumber}`,
          '┗━◈'
        ].join('\n'),
        mentions
      }, { quoted: info })
    } catch (e) {
      console.error('[REVELAR] Erro:', e)
      return send(from, { text: `❌ Erro ao revelar:\n${e.message}` }, { quoted: info })
    }
  }
}
