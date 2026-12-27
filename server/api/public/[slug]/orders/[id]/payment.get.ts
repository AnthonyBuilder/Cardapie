import { slugify } from '../../../../../../utils/menu'
import { orderReceipt } from '../../../../../../utils/orders'
import type { MercadoPagoPayment } from '../../../../../utils/mercadopago'

export default defineEventHandler(async (event) => {
  const slug = slugify(getRouterParam(event, 'slug') ?? '')
  const id = getRouterParam(event, 'id') ?? ''
  if (!slug || !/^[a-f0-9]{32}$/.test(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Pedido não encontrado.' })
  }

  const restaurant = await getRestaurantBySlug(slug)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.' })
  const order = await getRestaurantOrder(restaurant.id, id)
  if (!order || order.paymentMethod !== 'pix') {
    throw createError({ statusCode: 404, statusMessage: 'Pedido não encontrado.' })
  }

  if (order.mercadoPagoPaymentId) {
    const payment = await mercadoPagoFetch(`/v1/payments/${encodeURIComponent(order.mercadoPagoPaymentId)}`) as MercadoPagoPayment
    if (payment.status === 'approved' && order.paymentStatus !== 'pago') {
      const updated = await updateRestaurantOrder(restaurant.id, id, { paymentStatus: 'pago' })
      setResponseHeader(event, 'Cache-Control', 'no-store')
      return orderReceipt(updated)
    }
    if ((payment.status === 'rejected' || payment.status === 'cancelled') && order.paymentStatus !== 'pendente') {
      const updated = await updateRestaurantOrder(restaurant.id, id, { paymentStatus: 'pendente' })
      setResponseHeader(event, 'Cache-Control', 'no-store')
      return orderReceipt(updated)
    }
  }

  setResponseHeader(event, 'Cache-Control', 'no-store')
  return orderReceipt(order)
})
