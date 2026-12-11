'use strict'

const QUANTIDADES_PERMITIDAS = new Set([10, 20, 30, 40, 50])
const DURACAO_PADRAO = 7 * 24 * 60 * 60
const INTERVALO_MS = 500
const EM_EXECUCAO = new Set()

const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))

function temPermissao(permissao) {
  return typeof permissao === 'function'
    ? Boolean(permissao())
    : Boolean(permissao)
}

function painel(config, linhas) {
  const nomeBot = config?.NomeDoBot || 'Sheik Knalha'
  return [
    `╔━◈『 *${nomeBot} • CLEAR* 』◈`,
    `┃`,
    ...linhas.map(linha => `┃ 𝄞 ${linha}`),
    `┗━◈`
  ].join('\n')
}

module.exports = {
  name: 'clear',
  description: 'Empurra mensagens alternando as mensagens temporárias do grupo',
  category: 'admin',
  aliases: ['limpar', 'limpeza'],
  needBotAdmin: true,

  async execute({
    sock,
    columbina,
    from,
    args,
    prefix,
    reply,
    reagir,
    isGroup,
    isDono,
    isAdm,
    isBotAdm,
    config
  }) {
    const bot = sock || columbina
    const quantidade = Number.parseInt(args?.[0] || '', 10)
    const prefixo = prefix || '!'

    if (!isGroup) {
      return reply(painel(config, [
        `*Status   »* Disponível apenas em grupos`
      ]))
    }

    if (!temPermissao(isDono) && !temPermissao(isAdm)) {
      return reply(painel(config, [
        `*Status   »* Apenas donos e administradores`
      ]))
    }

    if (!temPermissao(isBotAdm)) {
      return reply(painel(config, [
        `*Status   »* O bot precisa ser administrador`
      ]))
    }

    if (!QUANTIDADES_PERMITIDAS.has(quantidade)) {
      return reply(painel(config, [
        `*Uso      »* ${prefixo}clear 10, 20, 30, 40 ou 50`,
        `*Exemplo  »* ${prefixo}clear 20`
      ]))
    }

    if (EM_EXECUCAO.has(from)) {
      return reply(painel(config, [
        `*Status   »* Já existe uma limpeza em andamento`
      ]))
    }

    EM_EXECUCAO.add(from)
    await reagir('🧹').catch(() => {})

    let estadoOriginal = 0
    let estadoAtual = 0
    let concluidas = 0
    let erroExecucao = null

    try {
      const metadata = await bot.groupMetadata(from)
      estadoOriginal = Number(metadata?.ephemeralDuration) || 0
      estadoAtual = estadoOriginal
      const duracaoAtiva = estadoOriginal > 0 ? estadoOriginal : DURACAO_PADRAO

      await reply(painel(config, [
        `*Status   »* Limpeza iniciada 🧹`,
        `*Requests »* ${quantidade}`,
        `*Final    »* A configuração original será restaurada`
      ]))

      for (let i = 0; i < quantidade; i++) {
        const proximoEstado = estadoAtual > 0 ? 0 : duracaoAtiva
        await bot.groupToggleEphemeral(from, proximoEstado)
        estadoAtual = proximoEstado
        concluidas++

        if (i < quantidade - 1) await esperar(INTERVALO_MS)
      }
    } catch (e) {
      erroExecucao = e
    } finally {
      // As quantidades são pares, mas esta restauração também protege contra
      // falha ou interrupção no meio da sequência.
      if (estadoAtual !== estadoOriginal) {
        try {
          await bot.groupToggleEphemeral(from, estadoOriginal)
          estadoAtual = estadoOriginal
        } catch {}
      }
      EM_EXECUCAO.delete(from)
    }

    if (erroExecucao) {
      await reagir('❌').catch(() => {})
      return reply(painel(config, [
        `*Status   »* Limpeza interrompida`,
        `*Requests »* ${concluidas}/${quantidade}`,
        `*Erro     »* ${erroExecucao.message || 'Falha desconhecida'}`
      ]))
    }

    await reagir('✅').catch(() => {})
    return reply(painel(config, [
      `*Status   »* Limpeza concluída ✅`,
      `*Requests »* ${concluidas}/${quantidade}`,
      `*Grupo    »* Configuração original restaurada`
    ]))
  }
}
