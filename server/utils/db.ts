import { createHash } from 'node:crypto'
import { DEFAULT_BRAND_COLOR, isReservedSlug, newId, slugify, type Restaurant } from '../../utils/menu'
import { createOrder, OrderConflict, type Order, type OrderStatus, type PaymentStatus } from '../../utils/orders'
import { emptyClosingTimes } from '../../utils/closing'
import type { Expense } from '../../utils/management'
import { normalizeCouponCode, type Coupon } from '../../utils/coupons'

export interface User {
  id: string
  email: string
  restaurantId: string
  createdAt: number
  legalAcceptance?: { version: string; acceptedAt: number }
}
export interface StoredImage { contentType: string; data: string }

export async function getUserById(id: string): Promise<User | null> {
  const doc = await getAdminFirestore().collection('users').doc(id).get()
  return doc.exists ? doc.data() as User : null
}

export async function getRestaurantById(id: string): Promise<Restaurant | null> {
  const doc = await getAdminFirestore().collection('restaurants').doc(id).get()
  if (!doc.exists) return null
  const restaurant = doc.data() as Restaurant
  return { ...restaurant, plan: restaurant.plan === 'pro' ? 'pro' : 'free' }
}

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  const doc = await getAdminFirestore().collection('slugs').doc(slug).get()
  return doc.exists ? getRestaurantById(doc.get('restaurantId') as string) : null
}

export async function createRestaurantForUser(id: string, email: string, name: string, legalVersion: string): Promise<User> {
  const db = getAdminFirestore()
  const userRef = db.collection('users').doc(id)
  const restaurantId = newId() + newId()
  const restaurantRef = db.collection('restaurants').doc(restaurantId)
  const base = slugify(name).padEnd(3, '0')

  for (let n = 1; n <= 1000; n++) {
    const suffix = n === 1 ? '' : `-${n}`
    const slug = `${base.slice(0, 40 - suffix.length).replace(/-+$/g, '')}${suffix}`
    if (isReservedSlug(slug)) continue
    const slugRef = db.collection('slugs').doc(slug)
    const result = await db.runTransaction(async (tx) => {
      const userDoc = await tx.get(userRef)
      if (userDoc.exists) return userDoc.data() as User
      const slugDoc = await tx.get(slugRef)
      if (slugDoc.exists) return null
      const now = Date.now()
      const user: User = { id, email, restaurantId, createdAt: now, legalAcceptance: { version: legalVersion, acceptedAt: now } }
      const restaurant: Restaurant = {
        id: restaurantId, ownerId: id, plan: 'free', slug, name,
        description: '', whatsapp: '', address: '', hours: '', closingTimes: emptyClosingTimes(), deliveryFee: 0, minimumOrder: 0, pixKey: '',
        color: DEFAULT_BRAND_COLOR, logo: '', open: true,
        categories: [{ id: newId(), name: 'Cardápio' }], products: [], updatedAt: Date.now(),
      }
      tx.create(userRef, user)
      tx.create(restaurantRef, restaurant)
      tx.create(slugRef, { restaurantId })
      return user
    })
    if (result) return result
  }
  throw createError({ statusCode: 409, statusMessage: 'Não foi possível criar um link para o restaurante. Tente outro nome.' })
}

export async function updateRestaurant(current: Restaurant, next: Restaurant): Promise<void> {
  const db = getAdminFirestore()
  const restaurantRef = db.collection('restaurants').doc(current.id)
  const oldSlugRef = db.collection('slugs').doc(current.slug)
  const newSlugRef = db.collection('slugs').doc(next.slug)
  await db.runTransaction(async (tx) => {
    const saved = await tx.get(restaurantRef)
    if (!saved.exists) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
    if (saved.get('updatedAt') !== current.updatedAt || saved.get('slug') !== current.slug) {
      throw createError({ statusCode: 409, statusMessage: 'O cardápio foi alterado em outra sessão. Recarregue o painel antes de salvar.' })
    }
    if (next.slug !== current.slug) {
      const taken = await tx.get(newSlugRef)
      if (taken.exists && taken.get('restaurantId') !== current.id) {
        throw createError({ statusCode: 409, statusMessage: 'Esse link já está em uso. Escolha outro.' })
      }
      tx.set(newSlugRef, { restaurantId: current.id })
      tx.delete(oldSlugRef)
    }
    tx.set(restaurantRef, next)
  })
}

export async function createRestaurantOrder(slug: string, input: unknown): Promise<Order> {
  if (!input || typeof input !== 'object' || !('id' in input) || typeof input.id !== 'string' || !/^[a-f0-9]{32}$/.test(input.id)) {
    throw createError({ statusCode: 400, statusMessage: 'Identificador do pedido inválido.' })
  }
  const id = input.id
  const fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex')
  const db = getAdminFirestore()
  return db.runTransaction(async (tx) => {
    const slugDoc = await tx.get(db.collection('slugs').doc(slug))
    if (!slugDoc.exists) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.' })
    const restaurantRef = db.collection('restaurants').doc(slugDoc.get('restaurantId') as string)
    const orderRef = restaurantRef.collection('orders').doc(id)
    const restaurantDoc = await tx.get(restaurantRef)
    const existing = await tx.get(orderRef)
    if (existing.exists) {
      const order = existing.data() as Order
      if (order.requestFingerprint !== fingerprint) throw new OrderConflict('Este pedido já foi enviado com outros dados. Confirme com o restaurante.')
      return order
    }
    if (!restaurantDoc.exists) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.' })
    const restaurant = restaurantDoc.data() as Restaurant
    const couponCode = 'couponCode' in input && input.couponCode !== undefined ? normalizeCouponCode(input.couponCode) : undefined
    const couponRef = couponCode ? restaurantRef.collection('coupons').doc(couponCode) : null
    const couponDoc = couponRef ? await tx.get(couponRef) : null
    const coupon = couponDoc?.exists ? couponDoc.data() as Coupon : undefined
    const order = createOrder(input, restaurant, fingerprint, coupon)
    const quantities = new Map(order.items.map((item) => [item.productId, item.qty]))
    const allocations: { productId: string; qty: number }[] = []
    const products = restaurant.products.map((product) => {
      const qty = quantities.get(product.id)
      if (!qty || product.stock === undefined || product.stockUnlimited) return product
      if (product.stock < qty) throw new OrderConflict(`Estoque insuficiente para ${product.name}. Atualize o cardápio e revise o pedido.`)
      allocations.push({ productId: product.id, qty })
      return { ...product, stock: product.stock - qty }
    })
    if (allocations.length) {
      order.stockAllocations = allocations
      tx.set(restaurantRef, { ...restaurant, products, updatedAt: Math.max(Date.now(), restaurant.updatedAt + 1) })
    }
    if (couponRef && coupon) tx.set(couponRef, { ...coupon, usedBy: id })
    tx.create(orderRef, order)
    return order
  })
}

export async function listRestaurantOrders(restaurantId: string, cursor: string) {
  const collection = getAdminFirestore().collection('restaurants').doc(restaurantId).collection('orders')
  let query = collection.orderBy('createdAt', 'desc').limit(50)
  if (cursor) {
    const previous = await collection.doc(cursor).get()
    if (!previous.exists) throw createError({ statusCode: 400, statusMessage: 'Página de pedidos inválida.' })
    query = query.startAfter(previous)
  }
  const result = await query.get()
  const orders = result.docs.map((doc) => doc.data() as Order)
  return { orders, nextCursor: orders.length === 50 ? orders[orders.length - 1].id : null }
}

export async function listOrdersForReport(restaurantId: string, since: number, until: number): Promise<Order[]> {
  const result = await getAdminFirestore().collection('restaurants').doc(restaurantId).collection('orders')
    .where('createdAt', '>=', since).where('createdAt', '<=', until).orderBy('createdAt', 'desc').limit(5001).get()
  if (result.docs.length > 5000) {
    throw createError({ statusCode: 422, statusMessage: 'O relatório excede 5.000 pedidos neste período.' })
  }
  return result.docs.map((doc) => doc.data() as Order)
}

export async function listPaymentsForReport(restaurantId: string, since: number, until: number, periodOrders: Order[]): Promise<Order[]> {
  const result = await getAdminFirestore().collection('restaurants').doc(restaurantId).collection('orders')
    .where('paidAt', '>=', since).where('paidAt', '<=', until).orderBy('paidAt', 'desc').limit(5001).get()
  if (result.docs.length > 5000) throw createError({ statusCode: 422, statusMessage: 'O relatório excede 5.000 pagamentos neste período.' })
  const orders = new Map(periodOrders.map((order) => [order.id, order]))
  for (const doc of result.docs) {
    const order = doc.data() as Order
    orders.set(order.id, order)
  }
  return [...orders.values()]
}

export async function listExpenses(restaurantId: string, since: number, until: number): Promise<Expense[]> {
  const result = await getAdminFirestore().collection('restaurants').doc(restaurantId).collection('expenses')
    .where('occurredAt', '>=', since).where('occurredAt', '<=', until).orderBy('occurredAt', 'desc').limit(5001).get()
  if (result.docs.length > 5000) throw createError({ statusCode: 422, statusMessage: 'O relatório excede 5.000 despesas neste período.' })
  return result.docs.map((doc) => doc.data() as Expense)
}

export async function updateRestaurantOrder(restaurantId: string, id: string, changes: {
  status?: OrderStatus
  paymentStatus?: PaymentStatus
}): Promise<Order> {
  const db = getAdminFirestore()
  const ref = db.collection('restaurants').doc(restaurantId).collection('orders').doc(id)
  const restaurantRef = db.collection('restaurants').doc(restaurantId)
  return db.runTransaction(async (tx) => {
    const doc = await tx.get(ref)
    if (!doc.exists) throw createError({ statusCode: 404, statusMessage: 'Pedido não encontrado.' })
    const order = doc.data() as Order
    if (changes.status === 'saiu_entrega' && order.customer?.mode !== 'entrega') {
      throw createError({ statusCode: 400, statusMessage: 'A situação de entrega só pode ser usada em pedidos para entrega.' })
    }
    const wasCancelled = order.status === 'cancelado'
    const willBeCancelled = changes.status === 'cancelado'
    const couponRef = changes.status && wasCancelled !== willBeCancelled && order.couponCode
      ? restaurantRef.collection('coupons').doc(order.couponCode) : null
    const couponDoc = couponRef ? await tx.get(couponRef) : null
    const coupon = couponDoc?.exists ? couponDoc.data() as Coupon : undefined
    if (couponRef && (!coupon || (willBeCancelled ? coupon.usedBy !== order.id : coupon.usedBy !== null))) {
      throw createError({ statusCode: 409, statusMessage: 'Não foi possível alterar o pedido: o cupom não está disponível.' })
    }
    if (changes.status && wasCancelled !== willBeCancelled && order.stockAllocations?.length) {
      const restaurantDoc = await tx.get(restaurantRef)
      if (!restaurantDoc.exists) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
      const restaurant = restaurantDoc.data() as Restaurant
      const allocations = new Map(order.stockAllocations.map((item) => [item.productId, item.qty]))
      const adjust = (product: typeof restaurant.products[number]) => {
        const qty = allocations.get(product.id)
        if (!qty) return product
        if (product.stock === undefined) {
          throw createError({ statusCode: 409, statusMessage: `Defina o estoque de ${product.name} antes de alterar este pedido.` })
        }
        const stock = product.stock + (willBeCancelled ? qty : -qty)
        if (stock < 0 || stock > 1_000_000) throw createError({ statusCode: 409, statusMessage: `Não foi possível ajustar o estoque de ${product.name}.` })
        allocations.delete(product.id)
        return { ...product, stock }
      }
      const products = restaurant.products.map(adjust)
      const archivedProducts = (restaurant.archivedProducts || []).map(adjust)
      if (allocations.size) throw createError({ statusCode: 409, statusMessage: 'Produto do estoque não encontrado. Entre em contato com o suporte.' })
      tx.set(restaurantRef, { ...restaurant, products, archivedProducts, updatedAt: Math.max(Date.now(), restaurant.updatedAt + 1) })
    }
    if (couponRef && coupon) tx.set(couponRef, { ...coupon, usedBy: willBeCancelled ? null : order.id })
    const updated = { ...order, ...changes }
    if (changes.paymentStatus === 'pago' && order.paymentStatus !== 'pago') updated.paidAt = Date.now()
    if (changes.paymentStatus === 'pendente') delete updated.paidAt
    tx.set(ref, updated)
    return updated
  })
}

export async function getRestaurantOrder(restaurantId: string, id: string): Promise<Order | null> {
  const ref = getAdminFirestore().collection('restaurants').doc(restaurantId).collection('orders').doc(id)
  const doc = await ref.get()
  return doc.exists ? doc.data() as Order : null
}

export async function setRestaurantPlan(restaurantId: string, plan: 'free' | 'pro'): Promise<void> {
  const ref = getAdminFirestore().collection('restaurants').doc(restaurantId)
  await ref.set({ plan, updatedAt: Date.now() }, { merge: true })
}

export async function getImage(id: string): Promise<StoredImage | null> {
  const doc = await getAdminFirestore().collection('images').doc(id).get()
  return doc.exists ? doc.data() as StoredImage : null
}

export const saveImage = (id: string, img: StoredImage) =>
  getAdminFirestore().collection('images').doc(id).create(img)

export async function hitRateLimit(key: string, max: number, windowSec: number): Promise<boolean> {
  const db = getAdminFirestore()
  const ref = db.collection('rateLimits').doc(createHash('sha256').update(key).digest('hex'))
  return db.runTransaction(async (tx) => {
    const doc = await tx.get(ref)
    const now = Date.now()
    const current = doc.exists ? doc.data() as { count: number; resetAt: number } : null
    const next = !current || current.resetAt <= now
      ? { count: 1, resetAt: now + windowSec * 1000 }
      : { ...current, count: current.count + 1 }
    tx.set(ref, { ...next, expiresAt: new Date(next.resetAt) })
    return next.count > max
  })
}
