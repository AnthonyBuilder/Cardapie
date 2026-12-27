import { createHmac, timingSafeEqual } from 'node:crypto'

export interface MercadoPagoPayment {
  id?: number | string
  status?: string
  external_reference?: string
  metadata?: { restaurantId?: string; orderId?: string; planCheckout?: boolean }
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string
      qr_code_base64?: string
    }
  }
}

export function verifyMercadoPagoWebhook(event: H3Event, body: unknown): boolean {
  const config = useRuntimeConfig()
  const secret = String(config.mercadoPagoWebhookKey || process.env.MERCADO_PAGO_WEBHOOK_KEY || process.env.NUXT_MERCADO_PAGO_WEBHOOK_KEY || '')
  if (!secret) return true
  const signature = getRequestHeader(event, 'x-signature') || ''
  const requestId = getRequestHeader(event, 'x-request-id') || ''
  const parts = Object.fromEntries(signature.split(',').map((part) => {
    const [key, value] = part.trim().split('=')
    return [key, value]
  }))
  const data = body && typeof body === 'object'
    ? body as { data?: { id?: string | number } }
    : {}
  const id = String(data.data?.id || '')
  const template = `id:${id};request-id:${requestId};ts:${parts.ts};`
  const expected = createHmac('sha256', secret).update(template).digest('hex')
  const received = String(parts.v1 || '')
  if (received.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(received), Buffer.from(expected))
}

export async function mercadoPagoFetch(path: string, options: { method?: string; body?: unknown } = {}) {
  const config = useRuntimeConfig()
  const token = String(config.mercadoPagoAccessToken || process.env.MERCADO_PAGO_ACCESS_TOKEN || process.env.NUXT_MERCADO_PAGO_ACCESS_TOKEN || '')
  if (!token) throw createError({ statusCode: 503, statusMessage: 'O Mercado Pago não está configurado.' })
  const response = await fetch(`https://api.mercadopago.com${path}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': randomId(16),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const data = await response.json().catch(() => null) as unknown
  if (!response.ok) {
    const message = data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
      ? data.message
      : 'Não foi possível comunicar com o Mercado Pago.'
    throw createError({ statusCode: 502, statusMessage: message })
  }
  return data
}
