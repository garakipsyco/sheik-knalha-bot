'use strict'

// Usa a API ChatGPT v2 da zone.api.br
// Aliases: !deepsearch, !pesquisa, !busca, !ia, !search, !gpt, !chatgpt

module.exports = {
  name: 'deepsearch',
  description: 'Pesquisa profunda com IA — powered by ChatGPT',
  category: 'cmds-ia',
  aliases: ['pesquisa', 'busca', 'ia', 'search', 'gpt', 'chatgpt'],
  async execute({ columbina, from, info, reply, reagir, args, text, sender }) {
    const query = args?.join(' ') || text?.trim()

    if (!query) {
      return reply('❓ Informe o que deseja pesquisar.\n\n*Exemplo:* !deepsearch Quem é Kevin Vechiato?')
    }

    await reagir('🤔')

    const resposta = await chamarChatGPT(query, sender)

    if (!resposta.ok) {
      await reagir('❌')
      return reply(`❌ Erro ao consultar a IA.\n_Detalhes: ${resposta.erro}_`)
    }

    await reagir('✅')
    await reply([
      `╔━◈『 *Sheik Knalha IA* 』◈`,
      `┃`,
      resposta.texto.split('\n').map(l => `┃ ${l}`).join('\n'),
      `┗━◈`,
    ].join('\n'))
  }
}

/**
 * Chama a API ChatGPT v2 com fallback de API key.
 * @param {string} texto - Pergunta do usuário
 * @param {string} [session] - JID do remetente (usado como session ID)
 * @returns {{ ok: boolean, texto?: string, erro?: string }}
 */
async function chamarChatGPT(texto, session = null) {
  const apiKeys = ['garakigg', 'freekey']

  for (const apikey of apiKeys) {
    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30000)

      const params = new URLSearchParams({ apikey, text: texto })
      if (session) params.set('session', session.split('@')[0])

      const res = await fetch(
        `https://zone.api.br/api/v2/chatgpt?${params.toString()}`,
        { signal: controller.signal }
      )

      clearTimeout(timeout)

      const json = await res.json()

      if (json?.status && json?.result) {
        return { ok: true, texto: json.result.trim() }
      }
    } catch (e) {
      const motivo = e?.name === 'AbortError' ? 'timeout' : (e?.message || 'erro de rede')
      if (apikey === apiKeys[apiKeys.length - 1]) {
        return { ok: false, erro: motivo }
      }
    }
  }

  return { ok: false, erro: 'todas as API keys falharam' }
}

module.exports.chamarChatGPT = chamarChatGPT
