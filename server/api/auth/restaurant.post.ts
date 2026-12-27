import { LEGAL_VERSION } from '../../../utils/legal'

export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const identity = await getSessionIdentity(event)
  if (!identity) throw createError({ statusCode: 401, statusMessage: 'Faça login para continuar.' })
  const body = await readBody(event)
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 80) : ''
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Informe o nome do restaurante.' })
  if (!identity.email) throw createError({ statusCode: 400, statusMessage: 'A conta Firebase precisa ter um e-mail.' })
  if (body?.acceptedTerms !== true || body?.legalVersion !== LEGAL_VERSION) {
    throw createError({ statusCode: 400, statusMessage: 'Leia e aceite a versão atual dos termos e da política de privacidade.' })
  }
  await createRestaurantForUser(identity.uid, identity.email, name, LEGAL_VERSION)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { ok: true }
})
