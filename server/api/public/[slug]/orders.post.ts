import { slugify, ValidationError } from '../../../../utils/menu'
import { OrderConflict, orderReceipt } from '../../../../utils/orders'
import type { MercadoPagoPayment } from '../../../utils/mercadopago'

export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const slug = slugify(getRouterParam(event, 'slug') ?? '')
  if (!slug) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.' })
  if (await hitRateLimit(`order:${clientIp(event)}`, 30, 600)) {
    throw createError({ statusCode: 429, statusMessage: 'Muitos pedidos enviados. Tente novamente mais tarde.' })
  }
  const body = await readBody(event)
  const wantsPix = body && typeof body === 'object' && body.paymentMethod === 'pix'
  const restaurant = await getRestaurantBySlug(slug)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.' })
  const config = useRuntimeConfig()
  const hasAccessToken = !!(config.mercadoPagoAccessToken || process.env.MERCADO_PAGO_ACCESS_TOKEN || process.env.NUXT_MERCADO_PAGO_ACCESS_TOKEN)
  if (wantsPix && hasAccessToken &&
      (!body.customer || typeof body.customer.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.customer.email))) {
    throw createError({ statusCode: 400, statusMessage: 'Informe um e-mail válido para gerar o Pix.' })
  }
  if (wantsPix && !hasAccessToken && !restaurant.pixKey) {
    throw createError({ statusCode: 409, statusMessage: 'O Pix não está disponível.' })
  }
  try {
    const order = await createRestaurantOrder(slug, body)
    if (order.paymentMethod === 'pix' && hasAccessToken) {
      const origin = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
      const payment = await mercadoPagoFetch('/v1/payments', {
        method: 'POST',
        body: {
          transaction_amount: order.total / 100,
          description: `Pedido ${order.id.slice(0, 8).toUpperCase()} - ${order.restaurantName}`,
          payment_method_id: 'pix',
          notification_url: `${origin}/api/mercadopago/webhook`,
          external_reference: order.id,
          metadata: { restaurantId: order.restaurantId, orderId: order.id },
          payer: {
            first_name: order.customer.name,
            email: order.customer.email || `${order.id}@pagador.cardapie.local`,
          },
          date_of_expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        },
      }) as MercadoPagoPayment
      const transaction = payment.point_of_interaction?.transaction_data
      if (payment.id && transaction?.qr_code) {
        const updated = await updateRestaurantOrder(order.restaurantId, order.id, {
          mercadoPagoPaymentId: String(payment.id),
          pixQrCode: transaction.qr_code,
          pixQrCodeBase64: transaction.qr_code_base64 || '',
        })
        setResponseHeader(event, 'Cache-Control', 'no-store')
        return orderReceipt(updated)
      }
    }
    setResponseHeader(event, 'Cache-Control', 'no-store')
    return orderReceipt(order)
  } catch (error) {
    if (error instanceof ValidationError) throw createError({ statusCode: 400, statusMessage: error.message })
    if (error instanceof OrderConflict) throw createError({ statusCode: 409, statusMessage: error.message })
    throw error
  }
})
