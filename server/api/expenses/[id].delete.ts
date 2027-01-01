export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
  if (restaurant.plan !== 'pro') throw createError({ statusCode: 403, statusMessage: 'Despesas disponíveis no plano Pro.' })
  const id = getRouterParam(event, 'id') || ''
  if (!/^[a-zA-Z0-9_-]{4,40}$/.test(id)) throw createError({ statusCode: 404, statusMessage: 'Despesa não encontrada.' })
  const db = getAdminFirestore()
  const ref = db.collection('restaurants').doc(user.restaurantId).collection('expenses').doc(id)
  await db.runTransaction(async (tx) => {
    if (!(await tx.get(ref)).exists) throw createError({ statusCode: 404, statusMessage: 'Despesa não encontrada.' })
    tx.delete(ref)
  })
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { ok: true }
})
