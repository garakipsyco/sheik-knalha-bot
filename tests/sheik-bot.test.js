const test = require('node:test')
const assert = require('node:assert/strict')
const { contemLink, extrairTextoParaModeracao, classificarMidia } = require('../arquivos/js/moderacao.js')

test('links são detectados apenas em texto/legendas relevantes', () => {
  assert.equal(contemLink(extrairTextoParaModeracao({ conversation: 'https://example.com' })), true)
  assert.equal(contemLink(extrairTextoParaModeracao({ imageMessage: { caption: 'www.example.com' } })), true)
  assert.equal(contemLink(extrairTextoParaModeracao({ imageMessage: { url: 'https://media.whatsapp.internal/file' } })), false)
  assert.equal(contemLink(extrairTextoParaModeracao({ imageMessage: { directPath: '/v/t62.7118-24/abc' } })), false)
})

test('mídias permitidas e foto comum são classificadas corretamente', () => {
  assert.equal(classificarMidia({ stickerMessage: {} }).acao, 'permitir')
  assert.equal(classificarMidia({ videoMessage: {} }).acao, 'permitir')
  assert.equal(classificarMidia({ audioMessage: {} }).acao, 'permitir')
  assert.equal(classificarMidia({ imageMessage: {} }).acao, 'bloquear-foto-comum')
  assert.equal(classificarMidia({ viewOnceMessage: { message: { imageMessage: {} } } }).acao, 'permitir-view-once')
  assert.equal(classificarMidia({ viewOnceMessageV2: { message: { imageMessage: {} } } }).acao, 'permitir-view-once')
  assert.equal(classificarMidia({ ephemeralMessage: { message: { viewOnceMessageV2: { message: { imageMessage: {} } } } } }).acao, 'permitir-view-once')
})

test('propriedade isolada isViewOnce não libera foto comum', () => {
  assert.equal(classificarMidia({ imageMessage: { isViewOnce: true } }).acao, 'bloquear-foto-comum')
})
