const test = require('node:test')
const assert = require('node:assert/strict')
const { contemLink, ehComandoComLink, extrairTextoParaModeracao } = require('../arquivos/js/moderacao.js')
test('detecta links com protocolo, www e dominio sem protocolo', () => {
  for (const s of ['https://example.com/a','http://x.io','www.example.com','example.com/path','chat.whatsapp.com/abc','docs.google.com']) assert.equal(contemLink(s), true, s)
})
test('nao acusa texto comum sem dominio', () => {
  for (const s of ['Bom dia pessoal','Painel atualizado hoje','Somente administradores podem divulgar']) assert.equal(contemLink(s), false, s)
})
test('extrai somente texto e legenda, sem URLs internas de metadata', () => {
  const texto = extrairTextoParaModeracao({ imageMessage: { caption: 'Veja example.com' }, extendedTextMessage: { contextInfo: { externalAdReply: { sourceUrl: 'https://example.org' } } } })
  assert.match(texto, /example\.com/)
  assert.doesNotMatch(texto, /example\.org/)
})

test('nao considera link que aparece somente na mensagem citada', () => {
  const texto = extrairTextoParaModeracao({ extendedTextMessage: { text: 'Concordo', contextInfo: { quotedMessage: { conversation: 'https://example.com' } } } })
  assert.equal(contemLink(texto), false)
})


test('permite links em comandos de download iniciados pelo prefixo', () => {
  for (const msg of [
    '!ig https://www.instagram.com/p/abc/',
    '!instagram https://instagram.com/reel/abc/',
    '!insta https://instagram.com/p/abc/',
    '!tiktok https://www.tiktok.com/@user/video/123',
    '!tkk https://vm.tiktok.com/abc/',
    '!ig2 https://instagram.com/p/abc/ | mp4',
    '!tiktok2 https://tiktok.com/@user/video/123 | mp3',
    '!play https://youtu.be/abcdefghijk',
    '!gyt https://youtu.be/abcdefghijk | mp3'
  ]) assert.equal(ehComandoComLink(msg, '!'), true, msg)
})

test('aceita separador igual após comando e prefixo configurável', () => {
  assert.equal(ehComandoComLink('!ig = https://instagram.com/p/abc/', '!'), true)
  assert.equal(ehComandoComLink('.ig https://instagram.com/p/abc/', '.'), true)
})

test('nao libera links comuns nem comandos sem link', () => {
  assert.equal(ehComandoComLink('https://instagram.com/p/abc/', '!'), false)
  assert.equal(ehComandoComLink('!menu https://example.com', '!'), false)
  assert.equal(ehComandoComLink('!ig sem-link', '!'), false)
  assert.equal(ehComandoComLink('texto antes !ig https://instagram.com/p/abc/', '!'), false)
})
