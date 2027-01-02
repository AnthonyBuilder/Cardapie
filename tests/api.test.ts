// Testa as rotas reais de server/ com um ambiente mínimo que imita os auto-imports do Nitro/h3.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { LEGAL_VERSION } from '../utils/legal.ts'

// ---------- mocks do Nitro e do Firebase ----------
const mem = new Map<string, any>()
const g = globalThis as any
const snapshot = (key: string) => {
  const data = mem.get(key)
  return { id: key.split('/').pop(), path: key, exists: mem.has(key), data: () => structuredClone(data), get: (field: string) => data?.[field] }
}
let queue = Promise.resolve()
const collection = (path: string): any => {
  let size = 50
  let after = ''
  const filters: { field: string; op: string; value: number }[] = []
  const query = {
    where: (field: string, op: string, value: number) => { filters.push({ field, op, value }); return query },
    orderBy: () => query,
    limit: (n: number) => { size = n; return query },
    startAfter: (doc: any) => { after = doc.path; return query },
    get: async () => {
      const keys = [...mem.keys()].filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes('/'))
        .filter((key) => filters.every(({ field, op, value }) => op === '>=' ? mem.get(key)[field] >= value : mem.get(key)[field] <= value))
        .sort((a, b) => mem.get(b).createdAt - mem.get(a).createdAt || b.localeCompare(a))
      const start = after ? keys.indexOf(after) + 1 : 0
      return { docs: keys.slice(start, start + size).map(snapshot) }
    },
  }
  return {
  doc: (id: string) => {
    const key = `${path}/${id}`
    return {
      path: key,
      collection: (name: string) => collection(`${key}/${name}`),
      get: async () => snapshot(key),
      create: async (data: unknown) => {
        if (mem.has(key)) throw new Error('document already exists')
        mem.set(key, structuredClone(data))
      },
    }
  },
  orderBy: query.orderBy,
  where: query.where,
  }
}
g.getAdminFirestore = () => ({
  collection,
  runTransaction: (fn: (tx: any) => Promise<unknown>) => {
    const result = queue.then(async () => {
      const writes: (() => void)[] = []
      const tx = {
        get: async (ref: any) => snapshot(ref.path),
        create: (ref: any, data: unknown) => writes.push(() => {
          if (mem.has(ref.path)) throw new Error('document already exists')
          mem.set(ref.path, structuredClone(data))
        }),
        set: (ref: any, data: unknown) => writes.push(() => mem.set(ref.path, structuredClone(data))),
        delete: (ref: any) => writes.push(() => mem.delete(ref.path)),
      }
      const value = await fn(tx)
      writes.forEach((write) => write())
      return value
    })
    queue = result.then(() => undefined, () => undefined)
    return result
  },
})
const tokens = new Map<string, { uid: string; email: string; auth_time: number }>()
const sessions = new Map<string, { uid: string; email: string; auth_time: number }>()
const badAuth = (code: string) => Object.assign(new Error(code), { code })
g.getAdminAuth = () => ({
  verifyIdToken: async (token: string) => {
    const user = tokens.get(token)
    if (!user) throw badAuth('auth/invalid-id-token')
    return user
  },
  createSessionCookie: async (token: string) => {
    const user = tokens.get(token)
    if (!user) throw badAuth('auth/invalid-id-token')
    const cookie = `session-${token}`
    sessions.set(cookie, user)
    return cookie
  },
  verifySessionCookie: async (cookie: string, checkRevoked: boolean) => {
    assert.equal(checkRevoked, true)
    const user = sessions.get(cookie)
    if (!user) throw badAuth('auth/invalid-session-cookie')
    return user
  },
})
g.defineEventHandler = (fn: unknown) => fn
g.createError = (o: { statusCode: number; statusMessage?: string }) => Object.assign(new Error(o.statusMessage ?? ''), o)
g.readBody = async (e: any) => e.body
g.getCookie = (e: any, n: string) => e.cookies[n]
g.setCookie = (e: any, n: string, v: string, opts: any) => { e.setCookies[n] = { v, opts } }
g.deleteCookie = (e: any, n: string) => { e.setCookies[n] = { v: '', deleted: true } }
g.setResponseHeader = (e: any, k: string, v: string) => { e.headers[k] = v }
g.setResponseHeaders = (e: any, o: Record<string, string>) => Object.assign(e.headers, o)
g.getRouterParam = (e: any, n: string) => e.params[n]
g.getQuery = (e: any) => e.query || {}
g.getRequestIP = (e: any) => e.ip
g.getRequestHeader = (e: any, name: string) => e.requestHeaders[name]
g.getRequestURL = () => new URL('http://localhost:3000/')
g.getMethod = (e: any) => e.method
g.useRuntimeConfig = () => ({
  mercadoPagoAccessToken: '',
  mercadoPagoPublicKey: '',
  mercadoPagoWebhookKey: '',
})

const ev = (o: Record<string, unknown> = {}) => ({ body: undefined, cookies: {}, setCookies: {}, headers: {}, params: {}, requestHeaders: { origin: 'http://localhost:3000' }, method: 'POST', ip: '10.0.0.1', ...o }) as any

const routes: Record<string, (e: any) => Promise<any>> = {}
const load = async (rel: string) => (await import(pathToFileURL(resolve(import.meta.dirname, '..', rel)).href)).default

before(async () => {
  // emula o auto-import de server/utils
  for (const f of ['server/utils/security.ts', 'server/utils/db.ts', 'server/utils/session.ts']) {
    Object.assign(g, await import(pathToFileURL(resolve(import.meta.dirname, '..', f)).href))
  }
  routes.session = await load('server/api/auth/session.post.ts')
  routes.register = await load('server/api/auth/restaurant.post.ts')
  routes.logout = await load('server/api/auth/logout.post.ts')
  routes.me = await load('server/api/auth/me.get.ts')
  routes.getRestaurant = await load('server/api/restaurant/index.get.ts')
  routes.putRestaurant = await load('server/api/restaurant/index.put.ts')
  routes.upload = await load('server/api/upload.post.ts')
  routes.img = await load('server/api/img/[id].get.ts')
  routes.pub = await load('server/api/public/[slug].get.ts')
  routes.createOrder = await load('server/api/public/[slug]/orders.post.ts')
  routes.publicOrderStatus = await load('server/api/public/[slug]/orders/[id]/status.get.ts')
  routes.listOrders = await load('server/api/orders/index.get.ts')
  routes.alerts = await load('server/api/orders/alerts.get.ts')
  routes.report = await load('server/api/orders/report.get.ts')
  routes.patchOrder = await load('server/api/orders/[id].patch.ts')
  routes.billingPix = await load('server/api/billing/pix.post.ts')
  routes.billingCheckout = await load('server/api/billing/checkout.post.ts')
  routes.billingStatus = await load('server/api/billing/status.get.ts')
  routes.expenseCreate = await load('server/api/expenses/index.post.ts')
  routes.expenseDelete = await load('server/api/expenses/[id].delete.ts')
  routes.barcode = await load('server/api/products/barcode.post.ts')
  routes.couponCreate = await load('server/api/coupons/index.post.ts')
  routes.couponList = await load('server/api/coupons/index.get.ts')
  routes.couponValidate = await load('server/api/public/[slug]/coupons/validate.post.ts')
})

const rejects = async (p: Promise<unknown>, status: number) => {
  await assert.rejects(p, (e: any) => { assert.equal(e.statusCode, status, e.statusMessage); return true })
}
const cookieOf = (e: any) => ({ cs_firebase_session: e.setCookies.cs_firebase_session?.v })
async function login(uid: string, email: string) {
  const token = `token-${uid}`
  tokens.set(token, { uid, email, auth_time: Math.floor(Date.now() / 1000) })
  const e = ev({ body: { idToken: token } })
  const result = await routes.session(e)
  return { e, cookie: cookieOf(e), ...result }
}

let ownerCookie: Record<string, string>
let slugA = ''

test('novas cobranças Pro usam R$ 29,90 no Pix e na assinatura', async () => {
  const { cookie } = await login('billing-owner', 'billing@exemplo.com')
  await routes.register(ev({ cookies: cookie, body: { name: 'Cobrança', acceptedTerms: true, legalVersion: LEGAL_VERSION } }))
  const restaurant = await routes.getRestaurant(ev({ cookies: cookie }))
  const requests: { path: string; body: any }[] = []
  const previousFetch = g.mercadoPagoFetch
  g.mercadoPagoFetch = async (path: string, options?: { body: unknown }) => {
    requests.push({ path, body: options?.body })
    if (path === '/v1/payments') {
      return { id: 123, transaction_amount: 29.90, point_of_interaction: { transaction_data: { qr_code: 'pix' } } }
    }
    if (path === '/v1/payments/123') {
      return { status: 'pending', transaction_amount: 25.90, external_reference: `billing:${restaurant.id}` }
    }
    if (path === '/v1/payments/456') {
      return { status: 'pending', transaction_amount: 10, external_reference: 'billing:other-restaurant' }
    }
    return { id: 'subscription', init_point: 'https://example.com/checkout' }
  }
  try {
    const pix = await routes.billingPix(ev({ cookies: cookie }))
    await routes.billingCheckout(ev({ cookies: cookie }))
    assert.equal(requests[0].body.transaction_amount, 29.90)
    assert.equal(requests[1].body.auto_recurring.transaction_amount, 29.90)
    assert.equal(pix.amountCents, 2990)
    const status = await routes.billingStatus(ev({ cookies: cookie, query: { paymentId: '123' } }))
    assert.equal(status.amountCents, 2590)
    const otherStatus = await routes.billingStatus(ev({ cookies: cookie, query: { paymentId: '456' } }))
    assert.equal(otherStatus.amountCents, null)
  } finally {
    g.mercadoPagoFetch = previousFetch
  }
})

test('sessão Firebase e cadastro criam restaurante', async () => {
  const { e, cookie, needsRestaurant } = await login('owner', 'dono@exemplo.com')
  assert.equal(needsRestaurant, true)
  assert.equal(e.setCookies.cs_firebase_session.opts.httpOnly, true)
  ownerCookie = cookie
  assert.equal((await routes.me(ev({ cookies: ownerCookie }))).needsRestaurant, true)
  await rejects(routes.register(ev({ cookies: ownerCookie, body: { name: 'Pizzaria do Zé' } })), 400)
  await rejects(routes.register(ev({ cookies: ownerCookie, body: { name: 'Pizzaria do Zé', acceptedTerms: true, legalVersion: 'antiga' } })), 400)
  await rejects(routes.register(ev({ cookies: ownerCookie, body: { name: 'Pizzaria do Zé', acceptedTerms: false, legalVersion: LEGAL_VERSION } })), 400)
  assert.equal(mem.has('users/owner'), false)
  assert.deepEqual(await routes.register(ev({ cookies: ownerCookie, body: { name: 'Pizzaria do Zé', acceptedTerms: true, legalVersion: LEGAL_VERSION } })), { ok: true })
  assert.equal(mem.get('users/owner').legalAcceptance.version, LEGAL_VERSION)
  assert.equal(typeof mem.get('users/owner').legalAcceptance.acceptedAt, 'number')
  const me = await routes.me(ev({ cookies: ownerCookie }))
  assert.equal(me.user.email, 'dono@exemplo.com')
  const r = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  slugA = r.slug
  assert.equal(slugA, 'pizzaria-do-ze')
  assert.equal(r.plan, 'free')
})

test('contas existentes sem registro de aceite mantêm acesso', async () => {
  mem.set('users/legacy', { id: 'legacy', email: 'legacy@exemplo.com', restaurantId: 'legacy-restaurant', createdAt: 1 })
  const { cookie, needsRestaurant } = await login('legacy', 'legacy@exemplo.com')
  assert.equal(needsRestaurant, false)
  assert.equal((await routes.me(ev({ cookies: cookie }))).user.email, 'legacy@exemplo.com')
})

test('consulta de código de barras exige Pro e trata resultados e falhas do catálogo', async () => {
  const originalFetch = globalThis.fetch
  const owner = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  const path = `restaurants/${owner.id}`
  let requests = 0
  try {
    globalThis.fetch = async (input, init) => {
      requests++
      assert.match(String(input), /\/3274080005003\.json/)
      assert.match(String(input), /image_front_url,image_url/)
      assert.match(String((init?.headers as Record<string, string>)['User-Agent']), /^Cardavo\//)
      return Response.json({ status: 'success', product: { product_name_pt: 'Água', product_name: 'Water', brands: 'Marca', quantity: '1,5 L' } })
    }
    await rejects(routes.barcode(ev({ body: { code: '3274080005003' } })), 401)
    await rejects(routes.barcode(ev({ cookies: ownerCookie, body: { code: '3274080005003' } })), 403)
    assert.equal(requests, 0)
    mem.set(path, { ...owner, plan: 'pro' })
    await rejects(routes.barcode(ev({ cookies: ownerCookie, body: { code: '327/408' } })), 400)
    assert.equal(requests, 0)
    const event = ev({ cookies: ownerCookie, body: { code: '3274080005003' } })
    assert.deepEqual(await routes.barcode(event), { name: 'Água', description: 'Marca: Marca · Quantidade: 1,5 L', image: '' })
    assert.equal(event.headers['Cache-Control'], 'no-store')
    const image = 'https://images.openfoodfacts.org/images/products/327/408/000/5003/front_pt.1.400.jpg'
    globalThis.fetch = async () => Response.json({ status: 'success', product: { product_name: 'Água', image_front_url: image } })
    assert.deepEqual(await routes.barcode(ev({ cookies: ownerCookie, body: { code: '3274080005003' } })), { name: 'Água', description: '', image })
    globalThis.fetch = async () => Response.json({ status: 'success', product: { product_name: 'Água', image_front_url: 'https://example.com/image.jpg', image_url: image } })
    assert.equal((await routes.barcode(ev({ cookies: ownerCookie, body: { code: '3274080005003' } }))).image, image)
    globalThis.fetch = async () => new Response(null, { status: 404 })
    await rejects(routes.barcode(ev({ cookies: ownerCookie, body: { code: '3274080005003' } })), 404)
    globalThis.fetch = async () => Response.json({ status: 'success', product: { brands: 'Marca' } })
    await rejects(routes.barcode(ev({ cookies: ownerCookie, body: { code: '3274080005003' } })), 404)
    globalThis.fetch = async () => new Response(null, { status: 503 })
    await rejects(routes.barcode(ev({ cookies: ownerCookie, body: { code: '3274080005003' } })), 503)
    globalThis.fetch = async () => { throw new Error('Rede indisponível') }
    await rejects(routes.barcode(ev({ cookies: ownerCookie, body: { code: '3274080005003' } })), 502)
    mem.set(path, owner)
    await rejects(routes.barcode(ev({ cookies: ownerCookie, body: { code: '3274080005003' } })), 403)
  } finally {
    globalThis.fetch = originalFetch
    mem.set(path, owner)
  }
})

test('formas de pagamento são verificadas na criação sem impedir repetição idempotente', async () => {
  const { cookie } = await login('payment-owner', 'payment@example.com')
  await routes.register(ev({ cookies: cookie, body: { name: 'Pagamentos', acceptedTerms: true, legalVersion: LEGAL_VERSION } }))
  const restaurant = await routes.getRestaurant(ev({ cookies: cookie }))
  const product = { id: 'payment1', categoryId: restaurant.categories[0].id, name: 'Produto', description: '', price: 1000, image: '', available: true }
  const save = async (changes: object) => {
    const current = await routes.getRestaurant(ev({ cookies: cookie }))
    return routes.putRestaurant(ev({ cookies: cookie, body: { ...current, products: [product], ...changes } }))
  }
  await save({ pixKey: 'pix@example.com', paymentMethods: ['pix'] })
  assert.deepEqual((await routes.pub(ev({ params: { slug: restaurant.slug } }))).paymentMethods, ['pix'])
  const request = (id: string, method: string, total = 1000, couponCode?: string) => ev({ ip: '10.0.10.1', params: { slug: restaurant.slug }, body: {
    id, customer: { name: 'Ana', phone: '34999990000', mode: 'retirada', address: '', table: '', notes: '' },
    items: [{ productId: product.id, qty: 1, note: '', expectedPrice: 1000 }], paymentMethod: method, expectedTotal: total,
    ...(couponCode ? { couponCode } : {}),
  } })
  const pixRequest = request('1'.repeat(32), 'pix')
  const pix = await routes.createOrder(pixRequest)
  await save({ pixKey: '', paymentMethods: ['credito'] })
  assert.deepEqual(await routes.createOrder(pixRequest), pix)
  await rejects(routes.createOrder(request('2'.repeat(32), 'pix')), 409)
  await rejects(routes.createOrder(request('3'.repeat(32), 'debito')), 409)
  await rejects(routes.createOrder(request('4'.repeat(32), 'sem_pagamento')), 400)
  assert.equal((await routes.createOrder(request('5'.repeat(32), 'credito'))).paymentMethod, 'credito')
  await save({ pixKey: 'pix@example.com', paymentMethods: ['pix'] })
  const coupon = await routes.couponCreate(ev({ cookies: cookie, body: { amount: 1000 } }))
  await rejects(routes.createOrder(request('6'.repeat(32), 'combinar', 0, coupon.code)), 409)
  const free = await routes.createOrder(request('7'.repeat(32), 'sem_pagamento', 0, coupon.code))
  assert.equal(free.total, 0)
  assert.equal(free.paymentMethod, 'sem_pagamento')
})

test('cupons de uso único são aplicados atomicamente e liberados no cancelamento', async () => {
  const { cookie } = await login('coupon-owner', 'coupon@example.com')
  await routes.register(ev({ cookies: cookie, body: { name: 'Cupons', acceptedTerms: true, legalVersion: LEGAL_VERSION } }))
  const restaurant = await routes.getRestaurant(ev({ cookies: cookie }))
  assert.equal(restaurant.plan, 'free')
  const product = { id: 'coupon01', categoryId: restaurant.categories[0].id, name: 'Produto', description: '', price: 2000, image: '', available: true, stock: 3 }
  await routes.putRestaurant(ev({ cookies: cookie, body: { ...restaurant, pixKey: 'pix@example.com', deliveryFee: 500, products: [product] } }))
  await rejects(routes.couponCreate(ev({ body: { amount: 500 } })), 401)
  await rejects(routes.couponCreate(ev({ cookies: cookie, body: { amount: 0 } })), 400)
  const coupon = await routes.couponCreate(ev({ cookies: cookie, body: { amount: 700 } }))
  assert.match(coupon.code, /^[A-F0-9]{16}$/)
  assert.equal((await routes.couponList(ev({ cookies: cookie }))).coupons[0].code, coupon.code)
  const validate = (code: string, slug = restaurant.slug) => routes.couponValidate(ev({ params: { slug }, body: { code } }))
  assert.deepEqual(await validate(coupon.code.toLowerCase()), { code: coupon.code, amount: 700 })
  await rejects(validate(coupon.code, slugA), 404)
  const request = (id: string, total = 1800) => ev({ params: { slug: restaurant.slug }, body: {
    id, customer: { name: 'Ana', phone: '34999990000', mode: 'entrega', address: 'Rua 1', table: '', notes: '' },
    items: [{ productId: product.id, qty: 1, note: '', expectedPrice: 2000 }], paymentMethod: 'combinar',
    couponCode: coupon.code, expectedTotal: total,
  } })
  await rejects(routes.createOrder(request('c'.repeat(32), 1)), 409)
  const attempts = await Promise.allSettled([routes.createOrder(request('a'.repeat(32))), routes.createOrder(request('b'.repeat(32)))])
  const successes = attempts.filter((item): item is PromiseFulfilledResult<any> => item.status === 'fulfilled')
  assert.equal(successes.length, 1)
  const receipt = successes[0].value
  assert.equal(receipt.total, 1800)
  assert.equal(receipt.discount, 700)
  assert.deepEqual(await routes.createOrder(request(receipt.id)), receipt)
  await rejects(validate(coupon.code), 404)
  await routes.patchOrder(ev({ cookies: cookie, params: { id: receipt.id }, body: { status: 'cancelado' } }))
  await routes.patchOrder(ev({ cookies: cookie, params: { id: receipt.id }, body: { status: 'cancelado' } }))
  assert.equal((await validate(coupon.code)).amount, 700)
  await routes.patchOrder(ev({ cookies: cookie, params: { id: receipt.id }, body: { status: 'novo' } }))
  await rejects(validate(coupon.code), 404)
  await routes.patchOrder(ev({ cookies: cookie, params: { id: receipt.id }, body: { status: 'cancelado' } }))
  const otherId = receipt.id === 'a'.repeat(32) ? 'b'.repeat(32) : 'a'.repeat(32)
  await routes.createOrder(request(otherId))
  await rejects(routes.patchOrder(ev({ cookies: cookie, params: { id: receipt.id }, body: { status: 'novo' } })), 409)
  assert.equal((await routes.getRestaurant(ev({ cookies: cookie }))).products[0].stock, 2)
  const updatedRestaurant = await routes.getRestaurant(ev({ cookies: cookie }))
  await routes.putRestaurant(ev({ cookies: cookie, body: { ...updatedRestaurant, products: [{ ...updatedRestaurant.products[0], stockUnlimited: true }] } }))
  const largeCoupon = await routes.couponCreate(ev({ cookies: cookie, body: { amount: 3000 } }))
  const freeOrder = request('d'.repeat(32), 0)
  freeOrder.body.couponCode = largeCoupon.code
  await rejects(routes.createOrder(ev({ ...freeOrder, body: { ...freeOrder.body, paymentMethod: 'pix' } })), 400)
  const freeReceipt = await routes.createOrder(freeOrder)
  assert.equal(freeReceipt.total, 0)
  assert.equal(freeReceipt.discount, 2500)
  await routes.patchOrder(ev({ cookies: cookie, params: { id: freeReceipt.id }, body: { status: 'cancelado' } }))
  assert.equal((await validate(largeCoupon.code)).amount, 3000)
})

test('relatório exige Pro e considera somente pedidos do restaurante no período', async () => {
  const owner = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  const path = `restaurants/${owner.id}`
  await rejects(routes.report(ev({ cookies: ownerCookie })), 403)
  await rejects(routes.alerts(ev({ cookies: ownerCookie })), 403)
  mem.set(path, { ...mem.get(path), plan: 'pro' })
  const order = { id: 'd'.repeat(32), createdAt: Date.now() - 1000, status: 'novo', total: 1500, paymentStatus: 'pendente', customer: { name: 'Ana', mode: 'entrega', phone: 'secret', address: 'secret' }, items: [{ productId: 'p', name: 'Pizza', price: 1500, qty: 1, note: 'secret' }] }
  mem.set(`${path}/orders/${order.id}`, order)
  mem.set(`${path}/orders/${'e'.repeat(32)}`, { ...order, createdAt: Date.now() - 31 * 86400000 })
  mem.set(`${path}/orders/${'f'.repeat(32)}`, { ...order, id: 'f'.repeat(32), status: 'cancelado' })
  try {
    const report = await routes.report(ev({ cookies: ownerCookie }))
    assert.equal(report.count, 1)
    assert.equal(report.total, 1500)
    assert.equal(report.orderList.length, 2)
    const listed = report.orderList.find((item: { id: string }) => item.id === order.id)
    assert.deepEqual(listed, { id: order.id, createdAt: order.createdAt, customerName: 'Ana', mode: 'entrega', status: 'novo', total: 1500, items: [{ name: 'Pizza', qty: 1 }] })
    assert.deepEqual(report.products, [{ name: 'Pizza', quantity: 1 }])
    assert.deepEqual(report.orderStatuses.map((item: { status: string; count: number }) => [item.status, item.count]), [
      ['novo', 1], ['preparo', 0], ['pronto', 0], ['saiu_entrega', 0], ['concluido', 0], ['cancelado', 1],
    ])
    const alerts = await routes.alerts(ev({ cookies: ownerCookie }))
    assert.deepEqual(Object.keys(alerts.orders[0]).sort(), ['createdAt', 'id'])
  } finally {
    mem.delete(`${path}/orders/${order.id}`)
    mem.delete(`${path}/orders/${'e'.repeat(32)}`)
    mem.delete(`${path}/orders/${'f'.repeat(32)}`)
    mem.set(path, owner)
  }
})

test('estoque limita pedidos simultâneos, preserva repetição e devolve produtos arquivados', async () => {
  const { cookie } = await login('stock-owner', 'stock@exemplo.com')
  await routes.register(ev({ cookies: cookie, body: { name: 'Estoque', acceptedTerms: true, legalVersion: LEGAL_VERSION } }))
  const restaurant = await routes.getRestaurant(ev({ cookies: cookie }))
  const product = { id: 'stock001', categoryId: restaurant.categories[0].id, name: 'Lanche', description: '', price: 1000, image: '', available: true, stock: 2 }
  await routes.putRestaurant(ev({ cookies: cookie, body: { ...restaurant, products: [product] } }))
  const request = (id: string) => ev({ params: { slug: restaurant.slug }, body: {
    id, customer: { name: 'Ana', phone: '34999990000', mode: 'retirada', address: '', table: '', notes: '' },
    items: [{ productId: product.id, qty: 2, note: '', expectedPrice: 1000 }], paymentMethod: 'combinar', expectedTotal: 2000,
  } })
  const id = 'a'.repeat(32)
  const results = await Promise.allSettled([routes.createOrder(request(id)), routes.createOrder(request('b'.repeat(32)))])
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1)
  assert.equal(results.filter((item) => item.status === 'rejected').length, 1)
  const receipt = await routes.createOrder(request(id))
  assert.equal('stockAllocations' in receipt, false)
  let saved = await routes.getRestaurant(ev({ cookies: cookie }))
  assert.equal(saved.products[0].stock, 0)
  assert.equal((await routes.pub(ev({ params: { slug: restaurant.slug }, method: 'GET' }))).products[0].available, false)
  saved = await routes.putRestaurant(ev({ cookies: cookie, body: { ...saved, products: [{ ...saved.products[0], stockUnlimited: true }] } }))
  assert.equal((await routes.pub(ev({ params: { slug: restaurant.slug }, method: 'GET' }))).products[0].available, true)
  saved = await routes.putRestaurant(ev({ cookies: cookie, body: { ...saved, products: [] } }))
  assert.equal(saved.archivedProducts[0].stock, 0)
  await routes.patchOrder(ev({ cookies: cookie, params: { id }, body: { status: 'cancelado' } }))
  await routes.patchOrder(ev({ cookies: cookie, params: { id }, body: { status: 'cancelado' } }))
  saved = await routes.getRestaurant(ev({ cookies: cookie }))
  assert.equal(saved.archivedProducts[0].stock, 2)
  saved = await routes.putRestaurant(ev({ cookies: cookie, body: { ...saved, products: [saved.archivedProducts[0]] } }))
  assert.equal(saved.products[0].stock, 2)
  assert.equal(saved.archivedProducts.length, 0)
})

test('despesas e relatório Pro usam datas de pagamento, isolam restaurantes e validam período', async () => {
  const { cookie } = await login('finance-owner', 'finance@exemplo.com')
  await routes.register(ev({ cookies: cookie, body: { name: 'Financeiro', acceptedTerms: true, legalVersion: LEGAL_VERSION } }))
  const restaurant = await routes.getRestaurant(ev({ cookies: cookie }))
  const path = `restaurants/${restaurant.id}`
  const body = { description: 'Ingredientes', amount: 1250, date: '2026-12-15' }
  await rejects(routes.expenseCreate(ev({ cookies: cookie, body })), 403)
  mem.set(path, { ...restaurant, plan: 'pro' })
  await rejects(routes.expenseCreate(ev({ cookies: cookie, body: { ...body, date: '2026-02-30' } })), 400)
  const expense = await routes.expenseCreate(ev({ cookies: cookie, body }))
  const order = { id: 'c'.repeat(32), createdAt: Date.parse('2026-10-01T12:00:00Z'), paidAt: Date.parse('2026-12-15T12:00:00Z'), status: 'novo', total: 3000, paymentStatus: 'pago', paymentMethod: 'pix', items: [] }
  mem.set(`${path}/orders/${order.id}`, order)
  const legacy = { ...order, id: 'd'.repeat(32), createdAt: Date.parse('2026-12-16T12:00:00Z'), total: 2000 }
  delete legacy.paidAt
  mem.set(`${path}/orders/${legacy.id}`, legacy)
  const query = { from: '2026-12-01', to: '2026-12-31' }
  const report = await routes.report(ev({ cookies: cookie, method: 'GET', query }))
  assert.equal(report.revenue, 5000)
  assert.equal(report.legacyPayments, 1)
  assert.equal(report.expenseTotal, 1250)
  assert.equal(report.count, 1)
  await rejects(routes.report(ev({ cookies: cookie, method: 'GET', query: { from: '2025-01-01', to: '2026-01-01' } })), 400)
  const other = await login('owner', 'dono@exemplo.com')
  await rejects(routes.expenseDelete(ev({ cookies: other.cookie, params: { id: expense.id }, method: 'DELETE' })), 403)
  await routes.expenseDelete(ev({ cookies: cookie, params: { id: expense.id }, method: 'DELETE' }))
  assert.equal((await routes.report(ev({ cookies: cookie, method: 'GET', query }))).expenseTotal, 0)
})

test('cadastro: nome obrigatório, operação idempotente e slug único/reservado', async () => {
  await rejects(routes.register(ev({ body: { name: 'A' } })), 401)
  await rejects(routes.register(ev({ cookies: ownerCookie, body: { name: '' } })), 400)
  const ownerBefore = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  await routes.register(ev({ cookies: ownerCookie, body: { name: 'Outro', acceptedTerms: true, legalVersion: LEGAL_VERSION } }))
  assert.equal((await routes.getRestaurant(ev({ cookies: ownerCookie }))).id, ownerBefore.id)

  const second = await login('second', 'outro@exemplo.com')
  await routes.register(ev({ cookies: second.cookie, body: { name: 'Pizzaria do Zé', acceptedTerms: true, legalVersion: LEGAL_VERSION } }))
  const r2 = await routes.getRestaurant(ev({ cookies: second.cookie }))
  assert.equal(r2.slug, 'pizzaria-do-ze-2')

  const third = await login('third', 'painel@exemplo.com')
  await routes.register(ev({ cookies: third.cookie, body: { name: 'Painel', acceptedTerms: true, legalVersion: LEGAL_VERSION } }))
  const r3 = await routes.getRestaurant(ev({ cookies: third.cookie }))
  assert.equal(r3.slug, 'painel-2') // 'painel' é reservado
})

test('sessão rejeita tokens inválidos, login antigo e origem externa', async () => {
  await rejects(routes.session(ev({ body: { idToken: 'inválido' } })), 401)
  tokens.set('antigo', { uid: 'old', email: 'old@exemplo.com', auth_time: Math.floor(Date.now() / 1000) - 301 })
  await rejects(routes.session(ev({ body: { idToken: 'antigo' } })), 401)
  await rejects(routes.session(ev({ body: { idToken: 'token-owner' }, requestHeaders: { origin: 'https://externo.test' } })), 403)
  assert.equal((await login('owner', 'dono@exemplo.com')).needsRestaurant, false)
})

test('cadastros simultâneos reservam links diferentes', async () => {
  const first = await login('concurrent-a', 'a@exemplo.com')
  const second = await login('concurrent-b', 'b@exemplo.com')
  await Promise.all([
    routes.register(ev({ cookies: first.cookie, body: { name: 'Novo Restaurante', acceptedTerms: true, legalVersion: LEGAL_VERSION } })),
    routes.register(ev({ cookies: second.cookie, body: { name: 'Novo Restaurante', acceptedTerms: true, legalVersion: LEGAL_VERSION } })),
  ])
  const a = await routes.getRestaurant(ev({ cookies: first.cookie }))
  const b = await routes.getRestaurant(ev({ cookies: second.cookie }))
  assert.notEqual(a.slug, b.slug)
  assert.deepEqual(new Set([a.slug, b.slug]), new Set(['novo-restaurante', 'novo-restaurante-2']))
})

test('rotas do dono exigem login', async () => {
  await rejects(routes.getRestaurant(ev()), 401)
  await rejects(routes.putRestaurant(ev({ body: { name: 'X' } })), 401)
  await rejects(routes.upload(ev({ body: { dataUrl: 'data:image/png;base64,AAAA' } })), 401)
  await rejects(routes.report(ev()), 401)
  assert.equal((await routes.me(ev())).user, null)
  // sessão adulterada
  await rejects(routes.getRestaurant(ev({ cookies: { cs_firebase_session: ownerCookie.cs_firebase_session + 'x' } })), 401)
  await rejects(routes.putRestaurant(ev({ cookies: ownerCookie, body: { name: 'X' }, requestHeaders: { origin: 'https://externo.test' } })), 403)
})

test('erros de infraestrutura do Firebase não são tratados como sessão inválida', async () => {
  const original = g.getAdminAuth
  g.getAdminAuth = () => ({ verifySessionCookie: async () => { throw new Error('Firebase indisponível') } })
  try {
    await assert.rejects(routes.getRestaurant(ev({ cookies: ownerCookie })), /Firebase indisponível/)
  } finally {
    g.getAdminAuth = original
  }
})

test('salvar cardápio e consultar a visão pública (sem vazar dados do dono)', async () => {
  const cur = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  const cat = cur.categories[0].id
  const saved = await routes.putRestaurant(ev({
    cookies: ownerCookie,
    body: {
      ...cur, whatsapp: '(34) 99999-0000', deliveryFee: 700, minimumOrder: 3000, plan: 'pro', ownerId: 'hacker',
      products: [{ id: 'prod0001', categoryId: cat, name: 'Calabresa', price: 4500, description: 'Grande' }],
    },
  }))
  assert.equal(saved.plan, 'free') // cliente não promove o próprio plano
  assert.equal(saved.whatsapp, '5534999990000')
  assert.equal(saved.deliveryFee, 700)
  assert.equal(saved.minimumOrder, 3000)
  assert.equal(saved.products.length, 1)

  const e = ev({ params: { slug: slugA } })
  const pub = await routes.pub(e)
  assert.equal(pub.name, 'Pizzaria do Zé')
  assert.equal(pub.deliveryFee, 700)
  assert.equal(pub.minimumOrder, 3000)
  assert.equal(pub.products[0].name, 'Calabresa')
  assert.equal('ownerId' in pub, false)
  assert.match(e.headers['Cache-Control'], /no-store/)
  await rejects(routes.pub(ev({ params: { slug: 'nao-existe' } })), 404)
})

test('trocar o link: libera o antigo, bloqueia conflito e reservados', async () => {
  const cur = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  await rejects(routes.putRestaurant(ev({ cookies: ownerCookie, body: { ...cur, slug: 'pizzaria-do-ze-2' } })), 409)
  await rejects(routes.putRestaurant(ev({ cookies: ownerCookie, body: { ...cur, slug: 'painel' } })), 400)
  await rejects(routes.putRestaurant(ev({ cookies: ownerCookie, body: { ...cur, name: '' } })), 400)

  const moved = await routes.putRestaurant(ev({ cookies: ownerCookie, body: { ...cur, slug: 'Zé Pizzaria' } }))
  assert.equal(moved.slug, 'ze-pizzaria')
  await rejects(routes.pub(ev({ params: { slug: slugA } })), 404)
  assert.equal((await routes.pub(ev({ params: { slug: 'ze-pizzaria' } }))).name, 'Pizzaria do Zé')
})

test('salvamento antigo não sobrescreve uma atualização mais recente', async (t) => {
  const old = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  t.mock.method(Date, 'now', () => old.updatedAt)
  const saved = await routes.putRestaurant(ev({ cookies: ownerCookie, body: { ...old, description: 'Nova descrição' } }))
  assert.ok(saved.updatedAt > old.updatedAt)
  await rejects(routes.putRestaurant(ev({ cookies: ownerCookie, body: { ...old, description: 'Alteração antiga' } })), 409)
  assert.equal((await routes.getRestaurant(ev({ cookies: ownerCookie }))).description, 'Nova descrição')
})

test('pedido registra preços do servidor, Pix manual e repetição idempotente', async () => {
  const current = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  const restaurant = await routes.putRestaurant(ev({ cookies: ownerCookie, body: {
    ...current, pixKey: 'pagamentos@exemplo.com', whatsapp: '',
    products: current.products.map((product: any) => ({ ...product, image: '/api/img/abcdef123456' })),
  } }))
  const body = {
    id: 'a'.repeat(32),
    customer: { name: 'Ana', phone: '(34) 99999-0000', mode: 'entrega', address: 'Rua A, 10', table: '', notes: 'Sem pressa' },
    items: [{ productId: 'prod0001', qty: 1, note: 'Sem cebola', expectedPrice: 4500, price: 1 }],
    paymentMethod: 'pix',
    expectedTotal: 5200,
  }
  const request = () => ev({ params: { slug: restaurant.slug }, body })
  const [created, repeated] = await Promise.all([routes.createOrder(request()), routes.createOrder(request())])
  assert.deepEqual(repeated, created)
  assert.equal(created.items[0].price, 4500)
  assert.equal(created.items[0].image, '/api/img/abcdef123456')
  assert.equal(created.total, 5200)
  assert.equal(created.pixKey, 'pagamentos@exemplo.com')
  assert.equal(created.paymentStatus, 'pendente')
  assert.equal(created.customer.phone, '5534999990000')
  assert.equal('restaurantId' in created, false)
  assert.equal('requestFingerprint' in created, false)
  const statusEvent = ev({ params: { slug: restaurant.slug, id: body.id }, method: 'GET' })
  assert.deepEqual(await routes.publicOrderStatus(statusEvent), {
    status: 'novo', statusLabel: 'Pedido recebido', items: [{ name: 'Calabresa', qty: 1, image: '/api/img/abcdef123456' }],
  })
  assert.match(statusEvent.headers['Cache-Control'], /no-store/)
  await rejects(routes.publicOrderStatus(ev({ params: { slug: restaurant.slug, id: 'invalid' }, method: 'GET' })), 404)
  await rejects(routes.publicOrderStatus(ev({ params: { slug: 'pizzaria-do-ze-2', id: body.id }, method: 'GET' })), 404)
  const listed = await routes.listOrders(ev({ cookies: ownerCookie, method: 'GET' }))
  assert.equal(listed.orders.length, 1)
  assert.equal(listed.orders[0].customer.address, 'Rua A, 10')
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body: { ...body, expectedTotal: 1 } })), 409)
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body: { ...body, id: 'b'.repeat(32), expectedTotal: 1 } })), 409)
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body: { ...body, id: 'e'.repeat(32), items: [{ ...body.items[0], expectedPrice: 1 }] } })), 409)
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body: { ...body, id: 'c'.repeat(32), items: [{ productId: 'missing', qty: 1, note: '' }] } })), 409)
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body: { ...body, id: 'd'.repeat(32), customer: { ...body.customer, address: '' } } })), 400)
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body: { ...body, id: 'f'.repeat(32), customer: { ...body.customer, phone: '' } } })), 400)
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body: { ...body, id: 'f'.repeat(32), customer: { ...body.customer, phone: '123' } } })), 400)
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body: { ...body, id: 'f'.repeat(32), customer: { ...body.customer, phone: undefined } } })), 400)
  await rejects(routes.createOrder(ev({ params: { slug: restaurant.slug }, body, requestHeaders: { origin: 'https://externo.test' } })), 403)
})

test('acompanhamento preserva foto do pedido e aceita pedidos antigos sem foto', async () => {
  const restaurant = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  const restaurantPath = `restaurants/${restaurant.id}`
  const orderPath = `${restaurantPath}/orders/${'a'.repeat(32)}`
  const originalOrder = mem.get(orderPath)
  const event = () => ev({ params: { slug: restaurant.slug, id: originalOrder.id }, method: 'GET' })
  try {
    mem.set(restaurantPath, { ...restaurant, products: [] })
    assert.equal((await routes.publicOrderStatus(event())).items[0].image, '/api/img/abcdef123456')
    const legacyItem = { ...originalOrder.items[0] }
    delete legacyItem.image
    mem.set(orderPath, { ...originalOrder, items: [legacyItem] })
    assert.equal((await routes.publicOrderStatus(event())).items[0].image, '')
    mem.set(restaurantPath, restaurant)
    assert.equal((await routes.publicOrderStatus(event())).items[0].image, '/api/img/abcdef123456')
  } finally {
    mem.set(restaurantPath, restaurant)
    mem.set(orderPath, originalOrder)
  }
})

test('apenas o restaurante dono pode listar e atualizar seus pedidos', async () => {
  const second = await login('second', 'outro@exemplo.com')
  const id = 'a'.repeat(32)
  await rejects(routes.listOrders(ev({ method: 'GET' })), 401)
  assert.equal((await routes.listOrders(ev({ cookies: second.cookie, method: 'GET' }))).orders.length, 0)
  await rejects(routes.patchOrder(ev({ cookies: second.cookie, params: { id }, body: { status: 'preparo' } })), 404)
  await rejects(routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { status: 'inválido' } })), 400)
  await rejects(routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { status: 'pronto', paymentStatus: 'pago' } })), 400)
  const prepared = await routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { status: 'preparo' } }))
  assert.equal(prepared.status, 'preparo')
  const restaurant = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  assert.deepEqual(await routes.publicOrderStatus(ev({ params: { slug: restaurant.slug, id }, method: 'GET' })), {
    status: 'preparo', statusLabel: 'Pedido em preparo', items: [{ name: 'Calabresa', qty: 1, image: '/api/img/abcdef123456' }],
  })
  assert.equal(prepared.paymentStatus, 'pendente')
  const paid = await routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { paymentStatus: 'pago' } }))
  assert.equal(paid.status, 'preparo')
  assert.equal(paid.paymentStatus, 'pago')
  assert.equal(typeof paid.paidAt, 'number')
  assert.equal((await routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { paymentStatus: 'pago' } }))).paidAt, paid.paidAt)
  assert.equal((await routes.listOrders(ev({ cookies: ownerCookie, method: 'GET' }))).orders[0].paymentStatus, 'pago')
  await routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { status: 'pronto' } }))
  assert.equal((await routes.publicOrderStatus(ev({ params: { slug: restaurant.slug, id }, method: 'GET' }))).statusLabel, 'Pronto para entrega')
  await routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { status: 'saiu_entrega' } }))
  assert.equal((await routes.publicOrderStatus(ev({ params: { slug: restaurant.slug, id }, method: 'GET' }))).statusLabel, 'Saiu para entrega')
  const concluded = await routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { status: 'concluido' } }))
  assert.equal(concluded.status, 'concluido')
  assert.equal((await routes.listOrders(ev({ cookies: ownerCookie, method: 'GET' }))).orders[0].status, 'concluido')
})

test('situação de saída para entrega é rejeitada para retirada e mesa', async () => {
  const restaurant = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  const original = mem.get(`restaurants/${restaurant.id}/orders/${'a'.repeat(32)}`)
  const id = 'b'.repeat(32)
  const path = `restaurants/${restaurant.id}/orders/${id}`
  try {
    for (const mode of ['retirada', 'mesa']) {
      mem.set(path, { ...original, id, status: 'pronto', customer: { ...original.customer, mode } })
      await rejects(routes.patchOrder(ev({ cookies: ownerCookie, params: { id }, body: { status: 'saiu_entrega' } })), 400)
      assert.equal(mem.get(path).status, 'pronto')
      const tracked = await routes.publicOrderStatus(ev({ params: { slug: restaurant.slug, id }, method: 'GET' }))
      assert.equal(tracked.statusLabel, mode === 'retirada' ? 'Pronto para retirada' : 'Pronto para servir')
    }
  } finally {
    mem.delete(path)
  }
})

test('lista de pedidos pagina sem misturar restaurantes', async () => {
  const owner = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  const original = mem.get(`restaurants/${owner.id}/orders/${'a'.repeat(32)}`)
  for (let n = 0; n < 51; n++) {
    const id = n.toString(16).padStart(32, '0')
    mem.set(`restaurants/${owner.id}/orders/${id}`, { ...original, id, createdAt: 1000 + n })
  }
  const first = await routes.listOrders(ev({ cookies: ownerCookie, method: 'GET' }))
  assert.equal(first.orders.length, 50)
  assert.ok(first.nextCursor)
  const next = await routes.listOrders(ev({ cookies: ownerCookie, method: 'GET', query: { cursor: first.nextCursor } }))
  assert.equal(next.orders.length, 2)
  assert.equal(new Set([...first.orders, ...next.orders].map((o: any) => o.id)).size, 52)
  assert.equal(next.nextCursor, null)
  await rejects(routes.listOrders(ev({ cookies: ownerCookie, method: 'GET', query: { cursor: '../other' } })), 400)
})

test('upload e entrega de imagem', async () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
  const { url } = await routes.upload(ev({ cookies: ownerCookie, body: { dataUrl: `data:image/png;base64,${png}` } }))
  assert.match(url, /^\/api\/img\/[a-f0-9]{20}$/)

  const e = ev({ params: { id: url.split('/').pop() } })
  const buf = await routes.img(e)
  assert.equal(e.headers['Content-Type'], 'image/png')
  assert.match(e.headers['Cache-Control'], /immutable/)
  assert.equal(buf.toString('base64'), png)

  await rejects(routes.upload(ev({ cookies: ownerCookie, body: { dataUrl: 'data:text/html;base64,PGI+' } })), 400)
  await rejects(routes.upload(ev({ cookies: ownerCookie, body: { dataUrl: 'data:image/png;base64,' + 'A'.repeat(430_000) } })), 413)
  await rejects(routes.img(ev({ params: { id: '../../etc/passwd' } })), 404)
  await rejects(routes.img(ev({ params: { id: 'abcdefgh12345678' } })), 404)

  // a imagem enviada pode ser usada em um produto; URLs de fora (http/javascript) são descartadas
  const cur = await routes.getRestaurant(ev({ cookies: ownerCookie }))
  const saved = await routes.putRestaurant(ev({
    cookies: ownerCookie,
    body: { ...cur, logo: url, products: cur.products.map((p: any) => ({ ...p, image: 'javascript:alert(1)' })) },
  }))
  assert.equal(saved.logo, url)
  assert.equal(saved.products[0].image, '')
})

test('logout apaga o cookie', async () => {
  const e = ev()
  await routes.logout(e)
  assert.equal(e.setCookies.cs_firebase_session.deleted, true)
})
