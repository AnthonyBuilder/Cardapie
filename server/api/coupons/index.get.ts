import type { Coupon } from '../../../utils/coupons'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const snapshot = await getAdminFirestore().collection('restaurants').doc(user.restaurantId).collection('coupons')
    .orderBy('createdAt', 'desc').limit(100).get()
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { coupons: snapshot.docs.map((doc) => doc.data() as Coupon) }
})
