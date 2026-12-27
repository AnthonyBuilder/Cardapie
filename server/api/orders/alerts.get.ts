export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
  if (restaurant.plan !== 'pro') throw createError({ statusCode: 403, statusMessage: 'Alertas disponíveis no plano Pro.' })
  const result = await listRestaurantOrders(user.restaurantId, '')
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { orders: result.orders.map(({ id, createdAt }) => ({ id, createdAt })) }
})
