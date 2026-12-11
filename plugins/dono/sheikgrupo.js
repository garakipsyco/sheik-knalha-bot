'use strict'

/**
 * sheikgrupo.js — Ativa ou desativa respostas por chamada de nome no grupo
 *
 * Coloque este arquivo em: plugins/dono/sheikgrupo.js
 *
 * Uso:
 *   !sheikgrupo on   — ativa (membros podem chamar "sheik [pergunta]")
 *   !sheikgrupo off  — desativa
 *   !sheikgrupo      — mostra status atual
 */

module.exports = {
  name: 'sheikgrupo',
  description: 'Ativa/desativa respostas por chamada de nome no grupo ("sheik ...")',
  category: 'dono',
  aliases: ['chatgrupo', 'sheikchat'],
  async execute({ from, reply, reagir, args, isGroup, isDono, isAdm }) {
    if (!isGroup) return reply('❌ Este comando só funciona em grupos.')

    if (!isDono() && !isAdm) {
      return reply('❌ Apenas o dono do bot ou administradores podem usar este comando.')
    }

    // Importa em runtime para evitar problema de circular require
    const { ativarGrupo, desativarGrupo, grupoEstaAtivo } = require('../../arquivos/js/sheikChat.js')

    const acao = args[0]?.toLowerCase()

    if (!acao) {
      const status = grupoEstaAtivo(from)
      return reply([
        `╔━◈『 *Sheik Chat — Grupo* 』◈`,
        `┃`,
        `┃ 𝄞 *Status  »* ${status ? 'Ativado ✅' : 'Desativado ❌'}`,
        `┃ 𝄞 *Ativar  »* !sheikgrupo on`,
        `┃ 𝄞 *Desativ »* !sheikgrupo off`,
        `┃`,
        `┃ Quando ativado, membros podem usar:`,
        `┃ *sheik [pergunta]*`,
        `┗━◈`,
      ].join('\n'))
    }

    if (acao === 'on' || acao === 'ativar' || acao === 'ligar') {
      ativarGrupo(from)
      await reagir('✅')
      return reply([
        `╔━◈『 *Sheik Chat* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* Ativado ✅`,
        `┃`,
        `┃ Membros podem agora chamar:`,
        `┃ *sheik [pergunta]*`,
        `┗━◈`,
      ].join('\n'))
    }

    if (acao === 'off' || acao === 'desativar' || acao === 'desligar') {
      desativarGrupo(from)
      await reagir('🔕')
      return reply([
        `╔━◈『 *Sheik Chat* 』◈`,
        `┃`,
        `┃ 𝄞 *Status »* Desativado 🔕`,
        `┃`,
        `┃ Comandos com prefixo continuam`,
        `┃ funcionando normalmente.`,
        `┗━◈`,
      ].join('\n'))
    }

    return reply('❓ Uso: *!sheikgrupo on* ou *!sheikgrupo off*')
  }
}
