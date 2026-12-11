const fs = require('fs')
const { tmpdir } = require('os')
const Crypto = require('crypto')
const ff = require('fluent-ffmpeg')
const webp = require('node-webpmux')
const path = require('path')

async function imageToWebp(media) {
  const tmpFileOut = path.join(tmpdir(), `${Crypto.randomBytes(6).readUIntLE(0, 6).toString(36)}.webp`)
  const tmpFileIn = path.join(tmpdir(), `${Crypto.randomBytes(6).readUIntLE(0, 6).toString(36)}.jpg`)
  fs.writeFileSync(tmpFileIn, media)
  await new Promise((resolve, reject) => {
    ff(tmpFileIn)
      .on('error', reject)
      .on('end', () => resolve(true))
      .addOutputOptions([
        '-vcodec', 'libwebp',
        '-vf', "scale='min(512,iw)':'min(512,ih)':force_original_aspect_ratio=decrease,fps=15, pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white@0.0, split [a][b]; [a] palettegen=reserve_transparent=on:transparency_color=ffffff [p]; [b][p] paletteuse"
      ])
      .save(tmpFileOut)
  })
  const buff = fs.readFileSync(tmpFileOut)
  try { fs.unlinkSync(tmpFileOut); fs.unlinkSync(tmpFileIn) } catch {}
  return buff
}

async function videoToWebp(media) {
  const tmpFileOut = path.join(tmpdir(), `${Crypto.randomBytes(6).readUIntLE(0, 6).toString(36)}.webp`)
  const tmpFileIn = path.join(tmpdir(), `${Crypto.randomBytes(6).readUIntLE(0, 6).toString(36)}.mp4`)
  fs.writeFileSync(tmpFileIn, media)
  await new Promise((resolve, reject) => {
    ff(tmpFileIn)
      .on('error', reject)
      .on('end', () => resolve(true))
      .addOutputOptions([
        '-vcodec', 'libwebp',
        '-vf', 'scale=220:220,fps=12,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white@0.0,split[a][b];[a]palettegen=reserve_transparent=on:transparency_color=ffffff[p];[b][p]paletteuse'
      ])
      .save(tmpFileOut)
  })
  const buff = fs.readFileSync(tmpFileOut)
  try { fs.unlinkSync(tmpFileOut); fs.unlinkSync(tmpFileIn) } catch {}
  return buff
}

async function writeExifToWebp(wMedia, metadata) {
  const tmpFileIn = path.join(tmpdir(), `${Crypto.randomBytes(6).readUIntLE(0, 6).toString(36)}.webp`)
  const tmpFileOut = path.join(tmpdir(), `${Crypto.randomBytes(6).readUIntLE(0, 6).toString(36)}.webp`)
  fs.writeFileSync(tmpFileIn, wMedia)

  if (metadata.packname || metadata.author) {
    const img = new webp.Image()
    const json = {
      'sticker-pack-id': 'MEU-BOT',
      'sticker-pack-name': metadata.packname || 'MEU BOT',
      'sticker-pack-publisher': metadata.author || 'Bot',
      'emojis': metadata.categories || ['🎨']
    }
    const exifAttr = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00])
    const jsonBuff = Buffer.from(JSON.stringify(json), 'utf-8')
    const exif = Buffer.concat([exifAttr, jsonBuff])
    exif.writeUIntLE(jsonBuff.length, 14, 4)
    await img.load(tmpFileIn)
    try { fs.unlinkSync(tmpFileIn) } catch {}
    img.exif = exif
    await img.save(tmpFileOut)
    return tmpFileOut
  }
  try { fs.unlinkSync(tmpFileIn) } catch {}
  return null
}

async function sendImageAsSticker2(sock, from, buffer, info, metadata = {}) {
  try {
    const wMedia = await imageToWebp(buffer)
    const outPath = await writeExifToWebp(wMedia, metadata)
    const finalBuffer = outPath ? fs.readFileSync(outPath) : wMedia
    await sock.sendMessage(from, { sticker: finalBuffer }, { quoted: info })
    if (outPath) try { fs.unlinkSync(outPath) } catch {}
    return true
  } catch (err) {
    console.error('Erro sticker imagem:', err)
    throw err
  }
}

async function sendVideoAsSticker2(sock, from, buffer, info, metadata = {}) {
  try {
    const wMedia = await videoToWebp(buffer)
    const outPath = await writeExifToWebp(wMedia, metadata)
    const finalBuffer = outPath ? fs.readFileSync(outPath) : wMedia
    await sock.sendMessage(from, { sticker: finalBuffer }, { quoted: info })
    if (outPath) try { fs.unlinkSync(outPath) } catch {}
    return true
  } catch (err) {
    console.error('Erro sticker vídeo:', err)
    throw err
  }
}

module.exports = { imageToWebp, videoToWebp, sendImageAsSticker2, sendVideoAsSticker2 }
