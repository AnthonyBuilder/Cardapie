import { summarizeOrders } from '../../../utils/reports'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
  if (restaurant.plan !== 'pro') throw createError({ statusCode: 403, statusMessage: 'Relatório disponível no plano Pro.' })
  const until = Date.now()
  const since = until - 30 * 24 * 60 * 60 * 1000
  const orders = await listOrdersForReport(user.restaurantId, since, until)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { since, until, ...summarizeOrders(orders) }
})
