'use strict'

const fs = require('fs')
const path = require('path')

let getPhoneNumberFromId = () => null
try {
  ;({ getPhoneNumberFromId } = require('../../arquivos/js/exports.js'))
} catch {}

const CAMPOS_DE_IDENTIDADE = [
  'id',
  'jid',
  'lid',
  'phoneNumber',
  'pn',
  'participant',
  'participantAlt',
  'sender',
  'senderPn',
  'author',
  'authorPn'
]

function normalizarJid(valor) {
  const texto = String(valor || '').trim()
  if (!texto) return ''

  const posicaoArroba = texto.lastIndexOf('@')
  if (posicaoArroba < 0) return texto

  const usuario = texto.slice(0, posicaoArroba).split(':')[0]
  const servidor = texto.slice(posicaoArroba + 1)
  return usuario && servidor ? `${usuario}@${servidor}` : texto
}

function numeroDoJid(valor) {
  return normalizarJid(valor).split('@')[0].replace(/\D/g, '')
}

function jidsDoParticipante(participante) {
  if (!participante) return []
  if (Array.isArray(participante)) {
    return [...new Set(participante.flatMap(jidsDoParticipante))]
  }
  if (typeof participante === 'string') {
    const jid = normalizarJid(participante)
    return jid ? [jid] : []
  }
  if (typeof participante !== 'object') return []

  return [...new Set(
    CAMPOS_DE_IDENTIDADE
      .flatMap(campo => jidsDoParticipante(participante[campo]))
      .filter(Boolean)
  )]
}

function conjuntosSeCruzam(a, b) {
  const conjuntoB = b instanceof Set ? b : new Set(b || [])
  return [...(a instanceof Set ? a : new Set(a || []))]
    .some(jid => conjuntoB.has(jid))
}

function telefoneResolvido(jid, membros) {
  try {
    const resolvido = normalizarJid(getPhoneNumberFromId(jid, membros))
    return resolvido.endsWith('@s.whatsapp.net') ? resolvido : ''
  } catch {
    return ''
  }
}

function jidsRelacionados(alvo, membros) {
  const relacionados = new Set(jidsDoParticipante(alvo))
  let alterou = true

  while (alterou) {
    alterou = false
    for (const membro of membros || []) {
      const idsMembro = new Set(jidsDoParticipante(membro))
      if (!conjuntosSeCruzam(relacionados, idsMembro)) continue
      for (const jid of idsMembro) {
        if (!relacionados.has(jid)) {
          relacionados.add(jid)
          alterou = true
        }
      }
    }

    for (const jid of [...relacionados]) {
      const telefone = telefoneResolvido(jid, membros)
      if (telefone && !relacionados.has(telefone)) {
        relacionados.add(telefone)
        alterou = true
      }
    }
  }

  return [...relacionados]
}

function encontrarMembro(alvo, membros) {
  const idsAlvo = new Set(jidsRelacionados(alvo, membros))
  return (membros || []).find(membro => {
    return conjuntosSeCruzam(idsAlvo, new Set(jidsDoParticipante(membro)))
  }) || null
}

function melhorJid(membro, fallback, membros = []) {
  const candidatos = [
    membro?.phoneNumber,
    membro?.pn,
    ...jidsDoParticipante(membro),
    telefoneResolvido(fallback, membros),
    fallback
  ].map(normalizarJid).filter(Boolean)

  return candidatos.find(jid => jid.endsWith('@s.whatsapp.net')) || candidatos[0] || ''
}

function mesmoParticipante(a, b, membros) {
  return conjuntosSeCruzam(
    new Set(jidsRelacionados(a, membros)),
    new Set(jidsRelacionados(b, membros))
  )
}

const CONFIG_FILE = process.env.SHEIK_AUTOAPRESENTAR_CONFIG_FILE ||
  path.resolve(__dirname, '../../arquivos/json/autoapresentar.json')
const MINUTO_MS = Math.max(
  50,
  Number(process.env.SHEIK_AUTOAPRESENTAR_MINUTO_MS) || 60_000
)
const PRAZO_MINUTOS = 5
const PRAZO_MS = PRAZO_MINUTOS * MINUTO_MS
const GRACA_FINAL_MS = Math.min(
  3_000,
  Math.max(20, Math.floor(MINUTO_MS / 20))
)
const JANELA_RESUMO_MS = Math.min(
  10_000,
  Math.max(10, Math.floor(MINUTO_MS / 6))
)
const INTERVALO_RESUMO_MS = MINUTO_MS

// grupoId => Map(token, pendencia)
const pendentes = new Map()

// Uma fila unica por grupo recebe entradas, avisos finais, remocoes e falhas.
// Assim todo o autoapresentar respeita um unico limite de uma mensagem por
// minuto, independentemente de quantas pessoas entrarem ao mesmo tempo.
const resumosPorGrupo = new Map()

// grupoId => Map(jid normalizado, horario da ultima mensagem)
// Mantem a atividade mesmo durante a pequena janela entre o fim do prazo e a
// requisicao de remocao, fechando a corrida que poderia banir quem apresentou.
const atividadesPorGrupo = new Map()

let RedLog = mensagem => console.error(mensagem)
try {
  ;({ RedLog } = require('../../arquivos/js/logger.js'))
} catch {}

function nomeDoBot(config) {
  return config?.NomeDoBot || 'Sheik Knalha'
}

function painel(config, linhas) {
  return [
    `╔━◈『 *${nomeDoBot(config)}* 』◈`,
    `┃`,
    ...linhas.map(linha => `┃ 𝄞 ${linha}`),
    `┗━◈`
  ].join('\n')
}

function lerConfiguracao() {
  try {
    if (!fs.existsSync(CONFIG_FILE)) return {}
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
  } catch (e) {
    RedLog(`[autoapresentar] Erro ao ler configuracao: ${e.message}`)
    return {}
  }
}

function salvarConfiguracao(configuracao) {
  fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true })
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(configuracao, null, 2))
}

function estaAtivo(grupoId) {
  return lerConfiguracao()[grupoId]?.ativo === true
}

function mapaDoGrupo(grupoId, criar = false) {
  let mapa = pendentes.get(grupoId)
  if (!mapa && criar) {
    mapa = new Map()
    pendentes.set(grupoId, mapa)
  }
  return mapa
}

function jidsDoEvento(evento) {
  return jidsDoParticipante([
    evento?.key?.participant,
    evento?.key?.participantAlt,
    evento?.participant,
    evento?.participantAlt,
    evento?.sender,
    evento?.senderPn
  ])
}

function limparAtividadesAntigas(grupoId, agora = Date.now()) {
  const atividades = atividadesPorGrupo.get(grupoId)
  if (!atividades) return

  const limite = agora - PRAZO_MS - INTERVALO_RESUMO_MS
  for (const [jid, horario] of atividades.entries()) {
    if (horario < limite) atividades.delete(jid)
  }
  if (!atividades.size) atividadesPorGrupo.delete(grupoId)
}

function registrarAtividade(grupoId, identidades, horario = Date.now()) {
  let atividades = atividadesPorGrupo.get(grupoId)
  if (!atividades) {
    atividades = new Map()
    atividadesPorGrupo.set(grupoId, atividades)
  }

  for (const jid of jidsDoParticipante(identidades)) {
    atividades.set(jid, Math.max(horario, atividades.get(jid) || 0))
  }
  limparAtividadesAntigas(grupoId, horario)
}

function identidadesDaPendencia(pendencia, membros = []) {
  return new Set(jidsRelacionados([
    pendencia?.participante,
    pendencia?.jid,
    ...[...(pendencia?.jids || [])]
  ], membros))
}

function pendenciaTeveAtividade(grupoId, pendencia, membros) {
  const atividades = atividadesPorGrupo.get(grupoId)
  if (!atividades?.size) return false

  const idsPendencia = identidadesDaPendencia(pendencia, membros)
  for (const [jid, horario] of atividades.entries()) {
    if (horario < pendencia.criadaEm) continue
    const idsAtividade = new Set(jidsRelacionados(jid, membros))
    if (conjuntosSeCruzam(idsPendencia, idsAtividade)) return true
  }
  return false
}

function cancelarPorIdentidades(grupoId, identidades, membros = []) {
  const mapa = mapaDoGrupo(grupoId)
  if (!mapa?.size) return 0

  const idsMensagem = new Set(jidsRelacionados(identidades, membros))
  let canceladas = 0

  for (const [token, pendencia] of [...mapa.entries()]) {
    if (!conjuntosSeCruzam(idsMensagem, identidadesDaPendencia(pendencia, membros))) continue
    pendencia.apresentou = true
    apagarPendencia(grupoId, token)
    canceladas++
  }
  return canceladas
}

function temEventosNoResumo(resumo) {
  return Boolean(
    resumo && (
      resumo.novos.size ||
      resumo.avisosFinais.size ||
      resumo.removidos.size ||
      resumo.falhas.size
    )
  )
}

function limparResumoDoGrupo(grupoId) {
  const resumo = resumosPorGrupo.get(grupoId)
  if (resumo?.timer) clearTimeout(resumo.timer)
  if (resumo?.timerLimpeza) clearTimeout(resumo.timerLimpeza)
  resumosPorGrupo.delete(grupoId)
}

function estadoDoResumo(grupoId, sock, nomeBot) {
  let resumo = resumosPorGrupo.get(grupoId)
  if (!resumo) {
    resumo = {
      sock,
      nomeBot,
      novos: new Map(),
      avisosFinais: new Map(),
      removidos: new Map(),
      falhas: new Map(),
      timer: null,
      timerLimpeza: null,
      ultimoEnvio: 0
    }
    resumosPorGrupo.set(grupoId, resumo)
  }

  if (sock) resumo.sock = sock
  if (nomeBot) resumo.nomeBot = nomeBot
  if (resumo.timerLimpeza) {
    clearTimeout(resumo.timerLimpeza)
    resumo.timerLimpeza = null
  }
  return resumo
}

function programarLimpezaDoResumo(grupoId) {
  const resumo = resumosPorGrupo.get(grupoId)
  if (!resumo || temEventosNoResumo(resumo) || mapaDoGrupo(grupoId)?.size) return

  if (resumo.timer) {
    clearTimeout(resumo.timer)
    resumo.timer = null
  }
  if (resumo.timerLimpeza) return

  const espera = Math.max(0, resumo.ultimoEnvio + INTERVALO_RESUMO_MS - Date.now())
  if (!resumo.ultimoEnvio || espera === 0) {
    resumosPorGrupo.delete(grupoId)
    return
  }

  resumo.timerLimpeza = setTimeout(() => {
    const atual = resumosPorGrupo.get(grupoId)
    if (atual === resumo && !temEventosNoResumo(atual) && !mapaDoGrupo(grupoId)?.size) {
      resumosPorGrupo.delete(grupoId)
    }
  }, espera)
  resumo.timerLimpeza.unref?.()
}

function removerTokenDoResumo(grupoId, token) {
  const resumo = resumosPorGrupo.get(grupoId)
  if (!resumo) return
  resumo.novos.delete(token)
  resumo.avisosFinais.delete(token)
  programarLimpezaDoResumo(grupoId)
}

function agendarResumo(grupoId, resumo) {
  if (!resumo || resumo.timer || !temEventosNoResumo(resumo)) return

  const limiteDoGrupo = resumo.ultimoEnvio
    ? Math.max(0, resumo.ultimoEnvio + INTERVALO_RESUMO_MS - Date.now())
    : 0
  const espera = Math.max(JANELA_RESUMO_MS, limiteDoGrupo)

  resumo.timer = setTimeout(() => {
    enviarResumoDoGrupo(grupoId).catch(e => {
      RedLog(`[autoapresentar] Erro no resumo agrupado: ${e.stack || e.message}`)
    })
  }, espera)
  resumo.timer.unref?.()
}

function enfileirarNoResumo(sock, grupoId, tipo, chave, pendencia) {
  const resumo = estadoDoResumo(grupoId, sock, pendencia?.nomeBot)

  if (tipo === 'removidos' || tipo === 'falhas') {
    const idsAlvo = identidadesDaPendencia(pendencia)
    for (const [token, aviso] of resumo.avisosFinais.entries()) {
      if (conjuntosSeCruzam(idsAlvo, identidadesDaPendencia(aviso))) {
        resumo.avisosFinais.delete(token)
      }
    }
  }

  resumo[tipo].set(chave, pendencia)
  agendarResumo(grupoId, resumo)
}

function cancelarTimers(pendencia) {
  if (!pendencia) return
  pendencia.cancelada = true
  if (pendencia.timer) clearTimeout(pendencia.timer)
  for (const timer of pendencia.timers || []) clearTimeout(timer)
  pendencia.timer = null
  pendencia.timers = []
}

function apagarPendencia(grupoId, token) {
  const mapa = mapaDoGrupo(grupoId)
  if (!mapa) return null

  const pendencia = mapa.get(token)
  cancelarTimers(pendencia)
  mapa.delete(token)
  removerTokenDoResumo(grupoId, token)
  if (mapa.size === 0) {
    pendentes.delete(grupoId)
    programarLimpezaDoResumo(grupoId)
  }
  return pendencia || null
}

function cancelarPendenciasDoGrupo(grupoId) {
  const mapa = mapaDoGrupo(grupoId)
  if (!mapa) {
    limparResumoDoGrupo(grupoId)
    atividadesPorGrupo.delete(grupoId)
    return 0
  }

  const quantidade = mapa.size
  for (const pendencia of mapa.values()) {
    cancelarTimers(pendencia)
  }
  pendentes.delete(grupoId)
  limparResumoDoGrupo(grupoId)
  atividadesPorGrupo.delete(grupoId)
  return quantidade
}

function cancelarPendenciasDeParticipantes(grupoId, participantes) {
  const mapa = mapaDoGrupo(grupoId)
  if (!mapa?.size) return 0

  const idsSaida = new Set(
    (participantes || []).flatMap(participante =>
      jidsDoParticipante(participante)
    )
  )
  let canceladas = 0

  for (const [token, pendencia] of [...mapa.entries()]) {
    if ([...pendencia.jids].some(jid => idsSaida.has(jid))) {
      apagarPendencia(grupoId, token)
      canceladas++
    }
  }

  return canceladas
}

function participanteAtual(pendencia, membros) {
  return encontrarMembro([
    pendencia.participante,
    pendencia.jid,
    ...pendencia.jids
  ], membros)
}

function botEhAdmin(sock, membros) {
  const bot = encontrarMembro([
    sock?.user?.id,
    sock?.user?.lid,
    sock?.user?.phoneNumber
  ], membros)
  return bot?.admin === 'admin' || bot?.admin === 'superadmin'
}

function pendenciaAindaAtiva(grupoId, token, pendencia) {
  const atual = mapaDoGrupo(grupoId)?.get(token)
  return atual === pendencia && !pendencia?.cancelada
}

function textoDasMencoes(lista) {
  return lista.map(pendencia => `@${numeroDoJid(pendencia.jid)}`).join(' ')
}

async function enviarResumoDoGrupo(grupoId) {
  const resumo = resumosPorGrupo.get(grupoId)
  if (!resumo) return
  resumo.timer = null

  const espera = resumo.ultimoEnvio + INTERVALO_RESUMO_MS - Date.now()
  if (resumo.ultimoEnvio && espera > 0) {
    resumo.timer = setTimeout(() => {
      enviarResumoDoGrupo(grupoId).catch(e => {
        RedLog(`[autoapresentar] Erro no resumo agrupado: ${e.stack || e.message}`)
      })
    }, espera)
    resumo.timer.unref?.()
    return
  }

  const novos = [...resumo.novos.entries()]
    .filter(([token, pendencia]) => pendenciaAindaAtiva(grupoId, token, pendencia))
    .map(([, pendencia]) => pendencia)
  const avisosFinais = [...resumo.avisosFinais.entries()]
    .filter(([token, pendencia]) => pendenciaAindaAtiva(grupoId, token, pendencia))
    .map(([, pendencia]) => pendencia)
  const removidos = [...resumo.removidos.values()]
  const falhas = [...resumo.falhas.values()]

  // Consome o lote antes do envio. Eventos que chegarem durante o await ficam
  // em um novo lote e respeitam o mesmo intervalo global.
  resumo.novos.clear()
  resumo.avisosFinais.clear()
  resumo.removidos.clear()
  resumo.falhas.clear()

  if (!novos.length && !avisosFinais.length && !removidos.length && !falhas.length) {
    programarLimpezaDoResumo(grupoId)
    return
  }

  const linhas = [`*Autoapresentação »* Resumo inteligente`]
  const mencoes = []

  if (novos.length) {
    linhas.push(
      `*Novos membros »* ${novos.length}`,
      textoDasMencoes(novos),
      `📸 *Apresentação obrigatória:* informe seu nome e sua idade.`,
      `*Prazo »* ${PRAZO_MINUTOS} minutos.`
    )
    mencoes.push(...novos.map(pendencia => pendencia.jid))
  }

  if (avisosFinais.length) {
    linhas.push(
      `*Último aviso »* Falta menos de 1 minuto`,
      textoDasMencoes(avisosFinais),
      `*Ação »* Apresente-se agora para não ser removido.`
    )
    mencoes.push(...avisosFinais.map(pendencia => pendencia.jid))
  }

  if (removidos.length) {
    linhas.push(
      `*Removidos »* ${removidos.length}`,
      textoDasMencoes(removidos),
      `*Motivo »* Não se apresentaram em ${PRAZO_MINUTOS} minutos.`
    )
    mencoes.push(...removidos.map(pendencia => pendencia.jid))
  }

  if (falhas.length) {
    linhas.push(
      `*Falhas na remoção »* ${falhas.length}`,
      textoDasMencoes(falhas),
      `*Ação »* Verifique se o bot continua administrador.`
    )
    mencoes.push(...falhas.map(pendencia => pendencia.jid))
  }

  // Reserva o intervalo antes do await para nenhum evento simultaneo abrir um
  // segundo envio dentro do mesmo minuto.
  resumo.ultimoEnvio = Date.now()
  try {
    await resumo.sock.sendMessage(grupoId, {
      text: painel({ NomeDoBot: resumo.nomeBot }, linhas),
      mentions: [...new Set(mencoes)]
    })
  } catch (e) {
    RedLog(`[autoapresentar] Nao foi possivel enviar resumo: ${e.message}`)
  }

  if (temEventosNoResumo(resumo)) agendarResumo(grupoId, resumo)
  else programarLimpezaDoResumo(grupoId)
}

async function removerSeNaoApresentou(sock, grupoId, token) {
  const mapa = mapaDoGrupo(grupoId)
  const pendencia = mapa?.get(token)
  if (!pendencia || pendencia.remocaoEmAndamento) return
  pendencia.remocaoEmAndamento = true

  try {
    // Pequena tolerancia para mensagens que chegaram no limite dos 5 minutos
    // mas ainda estavam sendo entregues/processadas pelo WhatsApp.
    await new Promise(resolve => setTimeout(resolve, GRACA_FINAL_MS))
    if (mapaDoGrupo(grupoId)?.get(token) !== pendencia || pendencia.cancelada || pendencia.apresentou) return

    const metadata = await sock.groupMetadata(grupoId)
    const membros = metadata?.participants || []

    // Segunda camada: consulta o registro de atividade usando todas as
    // identidades conhecidas (LID, telefone, participantAlt e metadata).
    if (pendenciaTeveAtividade(grupoId, pendencia, membros)) {
      pendencia.apresentou = true
      apagarPendencia(grupoId, token)
      return
    }

    const membro = participanteAtual(pendencia, membros)

    // O participante pode ter saído sozinho durante os 5 minutos.
    if (!membro) {
      apagarPendencia(grupoId, token)
      return
    }

    // Evita remover administradores caso o membro tenha sido promovido durante
    // o prazo. A remocao automatica vale somente para membros comuns.
    if (membro.admin === 'admin' || membro.admin === 'superadmin') {
      apagarPendencia(grupoId, token)
      return
    }

    if (!botEhAdmin(sock, membros)) {
      throw new Error('o bot nao e administrador do grupo')
    }

    // Ultima verificacao imediatamente antes da requisicao de remocao.
    if (mapaDoGrupo(grupoId)?.get(token) !== pendencia || pendencia.cancelada || pendencia.apresentou) return
    if (pendenciaTeveAtividade(grupoId, pendencia, membros)) {
      pendencia.apresentou = true
      apagarPendencia(grupoId, token)
      return
    }

    const jidRemocao = membro.id || membro.jid || membro.lid || pendencia.jid
    apagarPendencia(grupoId, token)
    await sock.groupParticipantsUpdate(grupoId, [jidRemocao], 'remove')
    enfileirarNoResumo(sock, grupoId, 'removidos', pendencia.jid, pendencia)
  } catch (e) {
    if (mapaDoGrupo(grupoId)?.get(token) === pendencia) apagarPendencia(grupoId, token)
    RedLog(`[autoapresentar] Nao foi possivel remover ${pendencia.jid} de ${grupoId}: ${e.stack || e.message}`)
    enfileirarNoResumo(sock, grupoId, 'falhas', pendencia.jid, pendencia)
  }
}

function criarPendencia(sock, grupoId, participante, membros, config, criadaEm = Date.now()) {
  const membro = encontrarMembro(participante, membros)
  const jid = melhorJid(membro, jidsDoParticipante(participante)[0], membros)
  if (!jid) return

  // Administradores não precisam cumprir a apresentação automática.
  if (membro?.admin === 'admin' || membro?.admin === 'superadmin') return

  if (mesmoParticipante(participante, [
    sock?.user?.id,
    sock?.user?.lid,
    sock?.user?.phoneNumber
  ], membros)) return

  const jids = new Set(jidsRelacionados([membro, participante, jid], membros))

  const mapa = mapaDoGrupo(grupoId, true)

  // Eventos duplicados de entrada podem chegar uma vez como LID e outra como
  // telefone. Mescla as identidades na mesma pendencia sem criar outro prazo.
  for (const atual of mapa.values()) {
    if (!conjuntosSeCruzam(identidadesDaPendencia(atual, membros), jids)) continue
    for (const identidade of jids) atual.jids.add(identidade)
    atual.jid = melhorJid(membro, atual.jid || jid, membros)
    return atual
  }

  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  const pendencia = {
    participante,
    jid,
    jids,
    nomeBot: nomeDoBot(config),
    criadaEm,
    apresentou: false,
    remocaoEmAndamento: false,
    timer: null,
    timers: [],
    cancelada: false
  }
  mapaDoGrupo(grupoId, true).set(token, pendencia)

  // A mensagem pode chegar enquanto o metadata do evento de entrada ainda
  // esta sendo consultado. Nesse caso ela ja vale como apresentacao.
  if (pendenciaTeveAtividade(grupoId, pendencia, membros)) {
    pendencia.apresentou = true
    apagarPendencia(grupoId, token)
    return
  }

  enfileirarNoResumo(sock, grupoId, 'novos', token, pendencia)

  // O membro pode enviar uma mensagem antes do aviso agrupado ser disparado.
  const aindaPendente = mapaDoGrupo(grupoId)?.get(token)
  if (!aindaPendente) return


  // Sem lembretes de 1, 2 e 3 minutos. Ha apenas um ultimo aviso quando
  // faltar um minuto para a remocao.
  const timerAvisoFinal = setTimeout(() => {
    const atual = mapaDoGrupo(grupoId)?.get(token)
    if (atual && !atual.cancelada) {
      enfileirarNoResumo(sock, grupoId, 'avisosFinais', token, atual)
    }
  }, (PRAZO_MINUTOS - 1) * MINUTO_MS)
  timerAvisoFinal.unref?.()
  aindaPendente.timers.push(timerAvisoFinal)

  aindaPendente.timer = setTimeout(() => {
    removerSeNaoApresentou(sock, grupoId, token).catch(e => {
      RedLog(`[autoapresentar] Erro no temporizador: ${e.stack || e.message}`)
    })
  }, PRAZO_MS)
  aindaPendente.timer.unref?.()
}

module.exports = {
  name: 'autoapresentar',
  description: 'Exige que novos membros enviem uma mensagem em ate 5 minutos',
  category: 'admin',
  aliases: ['autoapresentacao', 'apresentacao'],
  needBotAdmin: true,

  async execute({ from, args, prefix = '!', reply, reagir, isGroup, isAdm, isBotAdm, isDono, config }) {
    if (!isGroup) return reply(painel(config, [
      `*Erro »* ❌ Este comando funciona apenas em grupos.`
    ]))

    const dono = typeof isDono === 'function' ? isDono() : Boolean(isDono)
    if (!isAdm && !dono) return reply(painel(config, [
      `*Erro »* ❌ Apenas administradores podem usar este comando.`
    ]))

    const acao = String(args[0] || 'status').toLowerCase()
    const configuracao = lerConfiguracao()
    const ativo = configuracao[from]?.ativo === true

    if (['on', 'ativar', 'ligar', '1'].includes(acao)) {
      if (!isBotAdm) return reply(painel(config, [
        `*Erro »* ❌ Preciso ser administrador do grupo.`,
        `*Motivo »* A remoção automática exige permissão de admin.`
      ]))

      configuracao[from] = { ...(configuracao[from] || {}), ativo: true }
      salvarConfiguracao(configuracao)
      await reagir('✅')
      return reply(painel(config, [
        `*Recurso »* Autoapresentação`,
        `*Status  »* Ativado ✅`,
        `*Prazo   »* ${PRAZO_MINUTOS} minutos`,
        `*Alertas »* Entrada agrupada + último aviso`,
        `*Limite  »* No máximo 1 resumo por minuto`,
        `📸 *Apresentação obrigatória:* informe seu nome e sua idade ao entrar no grupo.`
      ]))
    }

    if (['off', 'desativar', 'desligar', '0'].includes(acao)) {
      configuracao[from] = { ...(configuracao[from] || {}), ativo: false }
      salvarConfiguracao(configuracao)
      cancelarPendenciasDoGrupo(from)
      await reagir('✅')
      return reply(painel(config, [
        `*Recurso »* Autoapresentação`,
        `*Status  »* Desativado ❌`
      ]))
    }

    if (!['status', 'ajuda', 'help'].includes(acao)) {
      return reply(painel(config, [
        `*Erro »* ❌ Opção inválida.`,
        `*Uso  »* ${prefix}autoapresentar on/off`
      ]))
    }

    return reply(painel(config, [
      `*Recurso »* Autoapresentação`,
      `*Status  »* ${ativo ? 'Ativado ✅' : 'Desativado ❌'}`,
      `*Prazo   »* ${PRAZO_MINUTOS} minutos`,
      `*Alertas »* Entrada agrupada + último aviso`,
      `*Limite  »* No máximo 1 resumo por minuto`,
      `*Uso     »* ${prefix}autoapresentar on/off`
    ]))
  },

  async onGroupParticipantsUpdate({ sock, columbina, update, config }) {
    const bot = sock || columbina
    const { id: grupoId, participants = [], action } = update || {}
    if (!bot || !grupoId) return

    if (action === 'remove') {
      cancelarPendenciasDeParticipantes(grupoId, participants)
      return
    }

    if (action !== 'add' || !estaAtivo(grupoId)) return

    const entradaEm = Date.now()
    let metadata
    try {
      metadata = await bot.groupMetadata(grupoId)
    } catch (e) {
      RedLog(`[autoapresentar] Nao foi possivel obter o grupo ${grupoId}: ${e.message}`)
      return
    }

    for (const participante of participants) {
      try {
        criarPendencia(bot, grupoId, participante, metadata?.participants || [], config, entradaEm)
      } catch (e) {
        RedLog(`[autoapresentar] Nao foi possivel avisar o participante: ${e.stack || e.message}`)
      }
    }
  },

  async onMessage({ sock, columbina, msg, message, info, messages }) {
    const bot = sock || columbina
    const evento = msg || message || info || messages?.[0]
    if (!bot || !evento?.message || evento.key?.fromMe) return

    const grupoId = evento.key?.remoteJid || ''
    if (!grupoId.endsWith('@g.us')) return

    const mapaAntesDaMensagem = mapaDoGrupo(grupoId)
    if (!mapaAntesDaMensagem?.size && !estaAtivo(grupoId)) return

    const identidadesBrutas = jidsDoEvento(evento)
    if (!identidadesBrutas.length) return
    const horario = Date.now()
    registrarAtividade(grupoId, identidadesBrutas, horario)

    if (!mapaDoGrupo(grupoId)?.size) return

    // Caminho imediato: normalmente participant ou participantAlt ja coincide
    // com uma das identidades armazenadas.
    cancelarPorIdentidades(grupoId, identidadesBrutas)
    if (!mapaDoGrupo(grupoId)?.size) return

    // Caminho reforcado: expande LID e telefone pelo metadata, registra os dois
    // lados e cancela todas as pendencias duplicadas da mesma pessoa.
    try {
      const metadata = await bot.groupMetadata(grupoId)
      const membros = metadata?.participants || []
      const identidadesExpandidas = jidsRelacionados(identidadesBrutas, membros)
      registrarAtividade(grupoId, identidadesExpandidas, horario)
      cancelarPorIdentidades(grupoId, identidadesExpandidas, membros)
    } catch (e) {
      RedLog(`[autoapresentar] Nao foi possivel cruzar LID/telefone da mensagem: ${e.message}`)
    }
  }
}
