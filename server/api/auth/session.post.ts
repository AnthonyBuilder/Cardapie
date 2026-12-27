export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const body = await readBody(event)
  if (!body || typeof body.idToken !== 'string' || body.idToken.length > 16_384) {
    throw createError({ statusCode: 400, statusMessage: 'Token de autenticação inválido.' })
  }
  const identity = await startSession(event, body.idToken)
  const user = await getUserById(identity.uid)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { needsRestaurant: !user }
})
