import { randomId } from '../utils/security'

// Recebe uma imagem já reduzida pelo navegador (data URL) e guarda no storage.
const DATA_URL = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/
const MAX_BASE64 = 420_000 // ~300 KB de imagem

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  if (await hitRateLimit(`upload:${user.id}`, 60, 3600)) {
    throw createError({ statusCode: 429, statusMessage: 'Muitos envios de imagem. Tente de novo mais tarde.' })
  }

  const body = (await readBody(event)) ?? {}
  const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : ''
  const m = DATA_URL.exec(dataUrl)
  if (!m) throw createError({ statusCode: 400, statusMessage: 'Imagem inválida (use WEBP, JPG ou PNG).' })
  if (m[2].length > MAX_BASE64) throw createError({ statusCode: 413, statusMessage: 'Imagem muito grande. Use uma menor.' })

  const id = randomId(10)
  await saveImage(id, { contentType: m[1], data: m[2] })
  return { url: `/api/img/${id}` }
})
