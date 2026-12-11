'use strict'

// ─────────────────────────────────────────────────────────────────────────────
// arquivos/js/menuResponder.js — Sheik Knalha
// Processa respostas de botões/listas interativas e encaminha ao menu plugin.
//
// Com single_select, a resposta chega sempre como:
//   listResponseMessage.singleSelectReply.selectedRowId  → "cat_*" | "game_*"
// Os caminhos nativeFlow e buttonsResponse são mantidos por compatibilidade.
// ─────────────────────────────────────────────────────────────────────────────

const menuPlugin = require('../../plugins/menu/menu.js')

/**
 * Extrai o ID de resposta de qualquer tipo de mensagem interativa.
 */
function extrairIdResposta(message) {
  if (!message) return null

  // nativeFlowResponseMessage (direto ou aninhado em interactiveResponseMessage)
  const nativeRaw =
    message.nativeFlowResponseMessage?.paramsJson ||
    message.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson

  if (nativeRaw) {
    if (typeof nativeRaw === 'string') {
      try {
        const parsed = JSON.parse(nativeRaw)
        return parsed?.id || parsed?.selectedId || nativeRaw
      } catch {
        return nativeRaw
      }
    }
    return String(nativeRaw)
  }

  // buttonsResponseMessage
  const btnRes = message.buttonsResponseMessage?.selectedButtonId
  if (btnRes) return btnRes

  // listResponseMessage — principal caminho para single_select
  const listRes = message.listResponseMessage?.singleSelectReply?.selectedRowId
  if (listRes) return listRes

  return null
}

/**
 * Verifica se o responseId é de responsabilidade do menu plugin.
 */
function isMenuResponse(id) {
  if (!id) return false
  return id.startsWith('cat_') || id.startsWith('game_')
}

/**
 * Processa a resposta interativa.
 * Retorna true se foi tratada, false caso contrário.
 */
async function processarRespostaInterativa(info, from, botSock, { prefix, config, gerenciadorComandos }) {
  const responseId = extrairIdResposta(info.message)
  if (!isMenuResponse(responseId)) return false

  try {
    const ctx = {
      sock:           botSock,
      columbina:      botSock,
      from,
      info,
      prefix,
      config,
      commandManager: gerenciadorComandos,
    }
    await menuPlugin.handleResponse(ctx, responseId)
    return true
  } catch (e) {
    console.error('[menuResponder] Erro ao processar resposta interativa:', e.message)
    return false
  }
}

module.exports = { processarRespostaInterativa, extrairIdResposta }
