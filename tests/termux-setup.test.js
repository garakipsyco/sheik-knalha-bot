const test = require('node:test')
const assert = require('node:assert/strict')
const config = require('../database/config.json')
const terminal = require('../lib/terminal-ui.js')

test('identidade Sheik Knalha e dados do proprietário estão configurados', () => {
  assert.equal(config.NomeDoBot, 'Sheik Knalha')
  assert.equal(config.NomeDoDono, 'Sheik')
  assert.equal(config.NumeroDoDono, '553287103239')
  assert.equal(config.LidDoDono, '33763375456380@lid')
})

test('interface Termux exporta seleção de conexão e gradiente', () => {
  assert.equal(typeof terminal.chooseConnectionMode, 'function')
  assert.equal(typeof terminal.printBanner, 'function')
  assert.equal(typeof terminal.gradient, 'function')
  assert.equal(terminal.gradient('Sheik'), 'Sheik')
})
