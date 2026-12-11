const axios = require('axios')
const FormData = require('form-data')
const { getFileBuffer } = require('../../arquivos/js/exports.js')

const ENDPOINT = 'https://zone.api.br/api/removebg'

function erroApi(data) {
  return (
    data?.msg ||
    data?.mensagem ||
    data?.message ||
    'resposta inválida'
  )
}

function resultadoValido(data) {
  return Boolean(data?.status && data?.imagem)
}

async function tentarMultipart(buffer, mimetype, field) {
  const ext =
    mimetype.includes('png') ? 'png' :
    mimetype.includes('webp') ? 'webp' :
    'jpg'

  const form = new FormData()

  form.append(field, buffer, {
    filename: `imagem.${ext}`,
    contentType: mimetype,
    knownLength: buffer.length
  })

  const { data } = await axios.post(
    ENDPOINT,
    form,
    {
      headers: {
        ...form.getHeaders(),
        'Content-Length': form.getLengthSync()
      },
      timeout: 60000,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      validateStatus: () => true
    }
  )

  return data
}

async function tentarJson(payload) {
  const { data } = await axios.post(
    ENDPOINT,
    payload,
    {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 60000,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      validateStatus: () => true
    }
  )

  return data
}

async function processarNaZone({ buffer, mimetype, whatsappUrl }) {
  const tentativas = [
    {
      nome: 'multipart:file',
      executar: () => tentarMultipart(buffer, mimetype, 'file')
    },
    {
      nome: 'multipart:image',
      executar: () => tentarMultipart(buffer, mimetype, 'image')
    },
    {
      nome: 'multipart:imagem',
      executar: () => tentarMultipart(buffer, mimetype, 'imagem')
    },
    {
      nome: 'json:image-base64',
      executar: () => tentarJson({
        image: buffer.toString('base64'),
        url: ''
      })
    },
    {
      nome: 'json:image-data-uri',
      executar: () => tentarJson({
        image: `data:${mimetype};base64,${buffer.toString('base64')}`,
        url: ''
      })
    }
  ]

  // Mantido por último porque a URL do WhatsApp normalmente aponta
  // para mídia criptografada, mas algumas APIs podem saber tratá-la.
  if (whatsappUrl) {
    tentativas.push({
      nome: 'json:url-whatsapp',
      executar: () => tentarJson({
        image: '',
        url: whatsappUrl
      })
    })
  }

  const erros = []

  for (const tentativa of tentativas) {
    try {
      const data = await tentativa.executar()

      if (resultadoValido(data)) {
        console.log(`[REMOVEBG][ZONE] Método aceito: ${tentativa.nome}`)
        return {
          data,
          metodo: tentativa.nome
        }
      }

      const motivo = erroApi(data)

      erros.push(`${tentativa.nome}: ${motivo}`)

      console.log(
        `[REMOVEBG][ZONE] Falhou ${tentativa.nome}:`,
        data
      )
    } catch (err) {
      let detalhe =
        err?.response?.data ||
        err?.message ||
        String(err)

      if (Buffer.isBuffer(detalhe)) {
        detalhe = detalhe.toString('utf8')
      }

      erros.push(
        `${tentativa.nome}: ${
          typeof detalhe === 'string'
            ? detalhe.slice(0, 180)
            : 'erro HTTP'
        }`
      )

      console.log(
        `[REMOVEBG][ZONE] Erro ${tentativa.nome}:`,
        detalhe
      )
    }
  }

  throw new Error(erros.join(' | '))
}

module.exports = {
  name: 'removebg',
  description: 'Remove o fundo de uma imagem',
  category: 'efeitos',
  aliases: [
    'rembg',
    'fundotransparente'
  ],

  async execute({
    columbina,
    from,
    info,
    reply,
    reagir
  }) {
    const msg = info?.message || {}

    const contextInfo =
      msg?.extendedTextMessage?.contextInfo ||
      msg?.imageMessage?.contextInfo ||
      {}

    const quoted =
      contextInfo?.quotedMessage ||
      {}

    // Funciona tanto respondendo uma foto quanto usando
    // !removebg na legenda da própria foto.
    const imgMsg =
      quoted?.imageMessage ||
      msg?.imageMessage

    if (!imgMsg) {
      return reply(
        '❗ Responda uma imagem com *!removebg* ou envie a foto com *!removebg* na legenda.'
      )
    }

    await reagir('⏳')

    try {
      const buffer =
        await getFileBuffer(
          imgMsg,
          'image'
        )

      if (!buffer?.length) {
        throw new Error(
          'Não consegui baixar a imagem citada do WhatsApp.'
        )
      }

      const mimetype =
        imgMsg.mimetype ||
        'image/jpeg'

      console.log(
        `[REMOVEBG][ZONE] Imagem capturada: ${buffer.length} bytes | ${mimetype}`
      )

      const resultado =
        await processarNaZone({
          buffer,
          mimetype,
          whatsappUrl: imgMsg.url
        })

      const imageUrl =
        resultado.data.imagem

      // A própria API informa que o arquivo expira rapidamente.
      // Portanto, baixa imediatamente o resultado.
      const respostaImagem =
        await axios.get(
          imageUrl,
          {
            responseType: 'arraybuffer',
            timeout: 30000,
            maxContentLength:
              32 * 1024 * 1024,
            validateStatus: status =>
              status >= 200 &&
              status < 300
          }
        )

      const png =
        Buffer.from(
          respostaImagem.data
        )

      if (!png.length) {
        throw new Error(
          'A URL retornada pela API não contém uma imagem válida.'
        )
      }

      await reagir('✅')

      return await columbina.sendMessage(
        from,
        {
          image: png,
          mimetype: 'image/png',
          caption: '✅ Fundo removido!'
        },
        {
          quoted: info
        }
      )
    } catch (err) {
      console.error(
        '[REMOVEBG][ZONE][FINAL]',
        err?.message || err
      )

      await reagir('❌').catch(() => {})

      return reply(
        '❌ A Zone não aceitou a imagem. ' +
        'Veja o console: agora ele informa qual formato foi recusado.'
      )
    }
  }
}
