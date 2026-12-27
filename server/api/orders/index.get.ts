import { orderReceipt } from '../../../utils/orders'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const cursor = getQuery(event).cursor
  if (cursor !== undefined && (typeof cursor !== 'string' || !/^[a-f0-9]{32}$/.test(cursor))) {
    throw createError({ statusCode: 400, statusMessage: 'Página de pedidos inválida.' })
  }
  const result = await listRestaurantOrders(user.restaurantId, cursor || '')
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { orders: result.orders.map(orderReceipt), nextCursor: result.nextCursor }
})
