export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })

  const paymentId = getQuery(event).paymentId
  let paymentStatus = ''
  let amountCents: number | null = null
  if (typeof paymentId === 'string' && /^\d+$/.test(paymentId)) {
    const payment = await mercadoPagoFetch(`/v1/payments/${encodeURIComponent(paymentId)}`) as {
      status?: string
      transaction_amount?: number
      external_reference?: string
      metadata?: { restaurantId?: string; planCheckout?: boolean }
    }
    const matchesMetadata = payment.metadata?.restaurantId === user.restaurantId && payment.metadata?.planCheckout === true
    const matchesReference = payment.external_reference === `billing:${user.restaurantId}`
    if (matchesMetadata || matchesReference) {
      paymentStatus = payment.status || ''
      if (typeof payment.transaction_amount === 'number' && Number.isFinite(payment.transaction_amount)) {
        amountCents = Math.round(payment.transaction_amount * 100)
      }
      if (payment.status === 'approved') await setRestaurantPlan(user.restaurantId, 'pro')
    }
  }

  const updated = await getRestaurantById(user.restaurantId)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { plan: updated?.plan || restaurant.plan, paymentStatus, amountCents }
})
