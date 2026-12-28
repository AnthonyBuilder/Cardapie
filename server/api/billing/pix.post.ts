import { PRO_PRICE_CENTS } from '../../../utils/plans'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const origin = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
  const payment = await mercadoPagoFetch('/v1/payments', {
    method: 'POST',
    body: {
      transaction_amount: PRO_PRICE_CENTS / 100,
      description: 'Plano Pro mensal - Cardapie',
      payment_method_id: 'pix',
      notification_url: `${origin}/api/mercadopago/webhook`,
      external_reference: `billing:${user.restaurantId}`,
      metadata: { restaurantId: user.restaurantId, planCheckout: true },
      payer: { email: user.email },
      date_of_expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    },
  }) as {
    id?: number
    status?: string
    transaction_amount?: number
    point_of_interaction?: {
      transaction_data?: { qr_code?: string; qr_code_base64?: string }
    }
  }

  const transaction = payment.point_of_interaction?.transaction_data
  if (!payment.id || !transaction?.qr_code) {
    throw createError({ statusCode: 502, statusMessage: 'O Mercado Pago não criou o Pix da assinatura.' })
  }

  setResponseHeader(event, 'Cache-Control', 'no-store')
  return {
    paymentId: String(payment.id),
    status: payment.status || 'pending',
    amountCents: typeof payment.transaction_amount === 'number' && Number.isFinite(payment.transaction_amount)
      ? Math.round(payment.transaction_amount * 100)
      : null,
    qrCode: transaction.qr_code,
    qrCodeBase64: transaction.qr_code_base64 || '',
  }
})
