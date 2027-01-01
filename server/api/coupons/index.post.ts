import { validateCouponAmount, type Coupon } from '../../../utils/coupons'
import { ValidationError } from '../../../utils/menu'
import { randomId } from '../../utils/security'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  if (await hitRateLimit(`coupon-create:${user.id}`, 60, 3600)) {
    throw createError({ statusCode: 429, statusMessage: 'Muitos cupons criados. Tente novamente mais tarde.' })
  }
  const body: unknown = await readBody(event)
  let amount: number
  try {
    amount = validateCouponAmount(body && typeof body === 'object' && 'amount' in body ? body.amount : undefined)
  } catch (error) {
    if (error instanceof ValidationError) throw createError({ statusCode: 400, statusMessage: error.message })
    throw error
  }
  const coupon: Coupon = { code: randomId(8).toUpperCase(), amount, createdAt: Date.now(), usedBy: null }
  await getAdminFirestore().collection('restaurants').doc(user.restaurantId).collection('coupons').doc(coupon.code).create(coupon)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return coupon
})
