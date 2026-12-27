import type { MercadoPagoPayment } from '../../utils/mercadopago'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  if (!verifyMercadoPagoWebhook(event, body)) {
    throw createError({ statusCode: 401, statusMessage: 'Notificação inválida.' })
  }
  const notification = body && typeof body === 'object' ? body as {
    type?: string
    topic?: string
    data?: { id?: string | number }
  } : {}
  const topic = notification.type || notification.topic || ''
  const id = notification.data?.id
  if (!id) return { ok: true }

  if (topic === 'subscription_preapproval') {
    const preapproval = await mercadoPagoFetch(`/preapproval/${encodeURIComponent(String(id))}`)
    const restaurantId = typeof preapproval === 'object' && preapproval && 'external_reference' in preapproval
      ? String(preapproval.external_reference || '')
      : ''
    const status = typeof preapproval === 'object' && preapproval && 'status' in preapproval
      ? String(preapproval.status || '')
      : ''
    if (/^[a-zA-Z0-9_-]{4,64}$/.test(restaurantId)) {
      await setRestaurantPlan(restaurantId, status === 'authorized' ? 'pro' : 'free')
    }
  }

  if (topic === 'payment') {
    const payment = await mercadoPagoFetch(`/v1/payments/${encodeURIComponent(String(id))}`) as MercadoPagoPayment
    const externalReference = String(payment.external_reference || '')
    const restaurantId = payment.metadata?.restaurantId || (externalReference.startsWith('billing:')
      ? externalReference.slice('billing:'.length)
      : '')
    const planCheckout = (payment.metadata as { planCheckout?: boolean } | undefined)?.planCheckout === true
      || externalReference === `billing:${restaurantId}`
    if (planCheckout && /^[a-zA-Z0-9_-]{4,64}$/.test(restaurantId)) {
      if (payment.status === 'approved') await setRestaurantPlan(restaurantId, 'pro')
      if (payment.status === 'rejected' || payment.status === 'cancelled') await setRestaurantPlan(restaurantId, 'free')
    }
    const orderId = payment.metadata?.orderId || payment.external_reference || ''
    if (/^[a-zA-Z0-9_-]{4,64}$/.test(restaurantId) && /^[a-f0-9]{32}$/.test(orderId)) {
      if (payment.status === 'approved') {
        await updateRestaurantOrder(restaurantId, orderId, { paymentStatus: 'pago' })
      } else if (payment.status === 'rejected' || payment.status === 'cancelled') {
        await updateRestaurantOrder(restaurantId, orderId, { paymentStatus: 'pendente' })
      }
    }
  }

  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { ok: true }
})
