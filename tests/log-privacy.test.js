const test = require('node:test')
const assert = require('node:assert/strict')
const logger = require('../arquivos/js/logger.js')

test('logs de PV exibem metadados e omitem o conteúdo da mensagem', () => {
  let output = ''
  const originalWrite = process.stdout.write
  process.stdout.write = function (chunk) { output += String(chunk); return true }
  try {
    logger.MsgLog({
      tipo: 'PV',
      remetente: 'Contato de teste',
      numero: '5511999999999',
      tipoMensagem: 'Texto',
      texto: 'CONTEUDO_PRIVADO_NAO_DEVE_APARECER'
    })
  } finally {
    process.stdout.write = originalWrite
  }
  assert.match(output, /Contato de teste/)
  assert.match(output, /5511999999999/)
  assert.match(output, /Texto/)
  assert.doesNotMatch(output, /CONTEUDO_PRIVADO_NAO_DEVE_APARECER/)
})
