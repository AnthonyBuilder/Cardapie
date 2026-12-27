export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return restaurant
})
