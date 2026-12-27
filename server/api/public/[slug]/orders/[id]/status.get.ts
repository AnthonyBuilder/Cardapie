import { slugify } from '../../../../../../utils/menu'
import { ORDER_STATUSES } from '../../../../../../utils/orders'

export default defineEventHandler(async (event) => {
  const slug = slugify(getRouterParam(event, 'slug') ?? '')
  const id = getRouterParam(event, 'id') ?? ''
  if (!slug || !/^[a-f0-9]{32}$/.test(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Pedido não encontrado.' })
  }
  if (await hitRateLimit(`order-status:${clientIp(event)}`, 120, 600)) {
    throw createError({ statusCode: 429, statusMessage: 'Muitas consultas. Tente novamente mais tarde.' })
  }
  const restaurant = await getRestaurantBySlug(slug)
  const order = restaurant ? await getRestaurantOrder(restaurant.id, id) : null
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Pedido não encontrado.' })
  if (!Object.hasOwn(ORDER_STATUSES, order.status)) {
    throw createError({ statusCode: 500, statusMessage: 'Situação do pedido indisponível.' })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { status: order.status }
})
