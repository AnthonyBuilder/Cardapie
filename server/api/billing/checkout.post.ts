import { PRO_PRICE_CENTS } from '../../../utils/plans'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const origin = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
  const result = await mercadoPagoFetch('/preapproval', {
    method: 'POST',
    body: {
      reason: 'Plano Pro — Cardapie',
      payer_email: user.email,
      external_reference: user.restaurantId,
      back_url: `${origin}/painel`,
      status: 'pending',
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        transaction_amount: PRO_PRICE_CENTS / 100,
        currency_id: 'BRL',
      },
    },
  }) as { id?: string; init_point?: string; sandbox_init_point?: string }
  if (!result.init_point && !result.sandbox_init_point) {
    throw createError({ statusCode: 502, statusMessage: 'O Mercado Pago não retornou o checkout da assinatura.' })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { id: result.id, checkoutUrl: result.init_point || result.sandbox_init_point }
})
