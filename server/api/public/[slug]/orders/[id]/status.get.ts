import { cleanImage, slugify } from '../../../../../../utils/menu'
import { ORDER_STATUSES, orderStatusLabel } from '../../../../../../utils/orders'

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
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Pedido não encontrado.' })
  const order = await getRestaurantOrder(restaurant.id, id)
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Pedido não encontrado.' })
  if (!Object.hasOwn(ORDER_STATUSES, order.status)) {
    throw createError({ statusCode: 500, statusMessage: 'Situação do pedido indisponível.' })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const products = new Map(restaurant.products.map((product) => [product.id, product]))
  return {
    status: order.status,
    statusLabel: orderStatusLabel(order.status, order.customer?.mode),
    items: order.items.map((item) => ({
      name: item.name, qty: item.qty, image: cleanImage(item.image ?? products.get(item.productId)?.image),
    })),
  }
})
