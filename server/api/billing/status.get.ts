export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })

  const paymentId = getQuery(event).paymentId
  let paymentStatus = ''
  if (typeof paymentId === 'string' && /^\d+$/.test(paymentId)) {
    const payment = await mercadoPagoFetch(`/v1/payments/${encodeURIComponent(paymentId)}`) as {
      status?: string
      metadata?: { restaurantId?: string; planCheckout?: boolean }
    }
    if (payment.metadata?.restaurantId === user.restaurantId && payment.metadata?.planCheckout) {
      paymentStatus = payment.status || ''
      if (payment.status === 'approved') await setRestaurantPlan(user.restaurantId, 'pro')
    }
  }

  const updated = await getRestaurantById(user.restaurantId)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { plan: updated?.plan || restaurant.plan, paymentStatus }
})
