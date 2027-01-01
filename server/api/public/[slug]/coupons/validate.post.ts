import { normalizeCouponCode, type Coupon } from '../../../../../utils/coupons'
import { slugify, ValidationError } from '../../../../../utils/menu'

export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const slug = slugify(getRouterParam(event, 'slug') ?? '')
  if (!slug) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.' })
  if (await hitRateLimit(`coupon-check:${clientIp(event)}`, 30, 600)) {
    throw createError({ statusCode: 429, statusMessage: 'Muitas consultas de cupom. Tente novamente mais tarde.' })
  }
  const body: unknown = await readBody(event)
  let code: string
  try {
    code = normalizeCouponCode(body && typeof body === 'object' && 'code' in body ? body.code : undefined)
  } catch (error) {
    if (error instanceof ValidationError) throw createError({ statusCode: 400, statusMessage: error.message })
    throw error
  }
  const restaurant = await getRestaurantBySlug(slug)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.' })
  const snapshot = await getAdminFirestore().collection('restaurants').doc(restaurant.id).collection('coupons').doc(code).get()
  const coupon = snapshot.exists ? snapshot.data() as Coupon : null
  if (!coupon || coupon.usedBy) throw createError({ statusCode: 404, statusMessage: 'Cupom inválido ou já utilizado.' })
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { code: coupon.code, amount: coupon.amount }
})
