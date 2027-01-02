import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  slugify, normalizePhone, formatBrl, matchesProductSearch, parsePrice, priceToInput, sanitizeRestaurantInput, toPublicView,
  buildOrderMessage, buildWhatsAppUrl, cartTotal, ValidationError, cleanImage,
  type Restaurant,
} from '../utils/menu.ts'
import { useCart } from '../composables/useCart.ts'
import { useOrderHistory } from '../composables/useOrderHistory.ts'
import { historyEntryFromReceipt, parseOrderHistory, prepareRepeatOrder } from '../utils/orderHistory.ts'
import { createOrder, orderReceipt, orderTrackingPath, orderWhatsAppMessage, ORDER_STATUSES, orderStatusLabel, orderStatusWhatsAppUrl, type OrderStatus } from '../utils/orders.ts'
import { filterReportOrders, summarizeOrders, summarizeOrderStatuses, summarizeOrderPayments, summarizePayments, summarizeFinanceChart } from '../utils/reports.ts'
import { paymentMethodLabel } from '../utils/payments.ts'
import type { Expense } from '../utils/management.ts'
import { closingNotice, emptyClosingTimes } from '../utils/closing.ts'
import { couponWhatsAppUrl } from '../utils/coupons.ts'
import { isOpenFoodFactsImage } from '../utils/openFoodFacts.ts'

const base = (): Restaurant => ({
  id: 'r1', ownerId: 'u1', plan: 'free', slug: 'pizzaria-do-ze', name: 'Pizzaria do Zé', description: '',
  whatsapp: '', address: '', hours: '', deliveryFee: 0, minimumOrder: 0, pixKey: '',
  color: '#e63946', logo: '', open: true, categories: [], products: [], updatedAt: 0,
})

test('slugify remove acentos e símbolos', () => {
  assert.equal(slugify('Pizzaria do Zé & Cia!'), 'pizzaria-do-ze-cia')
  assert.equal(slugify('  Açaí  da Praça '), 'acai-da-praca')
  assert.equal(slugify('---'), '')
})

test('normalizePhone', () => {
  assert.equal(normalizePhone('(34) 99999-0000'), '5534999990000')
  assert.equal(normalizePhone('+55 34 3333-4444'), '553433334444')
  assert.equal(normalizePhone('123'), '')
})

test('preços', () => {
  assert.equal(parsePrice('12,5'), 1250)
  assert.equal(parsePrice('1.234,56'), 123456)
  assert.equal(parsePrice('12.50'), 1250)
  assert.equal(parsePrice('abc'), 0)
  assert.equal(parsePrice('-5'), 500) // sinal é ignorado, nunca negativo
  assert.equal(priceToInput(1250), '12,50')
  assert.equal(formatBrl(4800), 'R$ 48,00')
})

test('compartilhamento de cupom prepara mensagem de uso único no WhatsApp', () => {
  const url = new URL(couponWhatsAppUrl({ code: 'ABCDEF0123456789', amount: 1250 }))
  assert.equal(url.origin, 'https://wa.me')
  assert.equal(url.pathname, '/')
  assert.match(url.searchParams.get('text') || '', /R\$\s*12,50/)
  assert.match(url.searchParams.get('text') || '', /ABCDEF0123456789/)
  assert.match(url.searchParams.get('text') || '', /uma utilização/)
})

test('busca de produtos considera nome e descrição sem diferenciar maiúsculas', () => {
  const product = { name: 'Pizza da Casa', description: 'Molho de tomate' }
  assert.equal(matchesProductSearch(product, '  PIZZA '), true)
  assert.equal(matchesProductSearch(product, 'TOMATE'), true)
  assert.equal(matchesProductSearch(product, 'hambúrguer'), false)
  assert.equal(matchesProductSearch(product, '   '), true)
})

test('sanitize: normaliza e descarta o que é inválido', () => {
  const r = sanitizeRestaurantInput({
    name: '  Novo Nome ', slug: 'Meu Cardápio', color: 'vermelho', whatsapp: '(34) 99999-0000',
    ownerId: 'hacker', plan: 'pro', id: 'x',
    deliveryFee: 800, minimumOrder: 3500,
    categories: [{ id: 'cat1abcd', name: 'Lanches' }, { name: '' }, { name: 'Bebidas' }],
    products: [
      { id: 'p1abcdef', categoryId: 'cat1abcd', name: 'X-Burger', price: 2500.4, image: 'javascript:alert(1)' },
      { categoryId: 'inexistente', name: 'Órfão', price: 1 },
      { categoryId: 'cat1abcd', name: 'Foto', price: -10, image: '/api/img/abcdef123456', available: false },
    ],
  }, base())
  assert.equal(r.name, 'Novo Nome')
  assert.equal(r.slug, 'meu-cardapio')
  assert.equal(r.color, '#e63946') // inválida -> mantém a atual
  assert.equal(r.whatsapp, '5534999990000')
  assert.equal(r.deliveryFee, 800)
  assert.equal(r.minimumOrder, 3500)
  assert.equal(r.ownerId, 'u1') // não aceita do cliente
  assert.equal(r.plan, 'free')
  assert.equal(r.id, 'r1')
  assert.equal(r.categories.length, 2)
  assert.equal(r.products.length, 2)
  assert.equal(r.products[0].price, 2500)
  assert.equal(r.products[0].image, '') // javascript: descartado
  assert.equal(r.products[1].price, 0)
  assert.equal(r.products[1].available, false)
  assert.equal(r.products[1].image, '/api/img/abcdef123456')
})

test('sanitize: erros de validação', () => {
  assert.throws(() => sanitizeRestaurantInput({ name: '' }, base()), ValidationError)
  assert.throws(() => sanitizeRestaurantInput({ name: 'A', slug: 'painel' }, base()), /reservado/)
  assert.throws(() => sanitizeRestaurantInput({ name: 'A', slug: 'ab' }, base()), /pelo menos 3/)
  assert.throws(() => sanitizeRestaurantInput({ name: 'A', whatsapp: '12' }, base()), /WhatsApp/)
  assert.throws(() => sanitizeRestaurantInput(null, base()), ValidationError)
})

test('formas de pagamento validam configuração e mantêm compatibilidade com restaurantes antigos', () => {
  const legacy = base()
  assert.deepEqual(toPublicView(legacy).paymentMethods, ['combinar'])
  assert.deepEqual(toPublicView({ ...legacy, pixKey: 'chave' }).paymentMethods, ['combinar', 'pix'])
  const saved = sanitizeRestaurantInput({ name: legacy.name, paymentMethods: ['credito', 'alelo'] }, legacy)
  assert.deepEqual(toPublicView(saved).paymentMethods, ['credito', 'alelo'])
  assert.deepEqual(sanitizeRestaurantInput({ name: legacy.name }, saved).paymentMethods, ['credito', 'alelo'])
  for (const paymentMethods of [[], ['invalido'], ['pix'], ['credito', 'credito']]) {
    assert.throws(() => sanitizeRestaurantInput({ name: legacy.name, paymentMethods }, legacy), ValidationError)
  }
  assert.throws(() => sanitizeRestaurantInput({ name: legacy.name, paymentMethods: ['pix'], pixKey: '  ' }, legacy), ValidationError)
})

test('relatório e mensagem identificam a forma de pagamento escolhida', () => {
  const product = { id: 'prod0001', categoryId: 'cat00001', name: 'Item', description: '', price: 1000, image: '', available: true }
  const order = createOrder({
    id: 'a'.repeat(32), paymentMethod: 'credito',
    customer: { name: 'Ana', phone: '34999990000', mode: 'retirada', address: '', table: '', notes: '' },
    items: [{ productId: product.id, qty: 1, note: '', expectedPrice: 1000 }], expectedTotal: 1000,
  }, { ...base(), products: [product], paymentMethods: ['credito'] }, 'fingerprint')
  assert.equal(paymentMethodLabel(order.paymentMethod), 'Cartão de crédito')
  assert.equal(paymentMethodLabel(undefined), 'Combinar com o restaurante')
  assert.match(orderWhatsAppMessage(orderReceipt(order)), /Pagamento: Cartão de crédito/)
  assert.deepEqual(summarizeOrderPayments([order]).find((item) => item.method === 'credito' && item.status === 'pendente'),
    { method: 'credito', status: 'pendente', count: 1, total: 1000 })
})

test('sanitize: limite de produtos do plano grátis', () => {
  const products = Array.from({ length: 10 }, (_, n) => ({ categoryId: 'cat1abcd', name: 'P' + n, price: 100 }))
  const input = { name: 'A', categories: [{ id: 'cat1abcd', name: 'C' }], products }
  assert.equal(sanitizeRestaurantInput(input, base()).products.length, 10)
  const overLimit = { ...input, products: [...products, { categoryId: 'cat1abcd', name: 'P10', price: 100 }] }
  assert.throws(() => sanitizeRestaurantInput(overLimit, base()), /até 10 produtos/)
  assert.equal(sanitizeRestaurantInput(overLimit, { ...base(), plan: 'pro' }).products.length, 11)

  const proLimit = { ...input, products: Array.from({ length: 40 }, (_, n) => ({ categoryId: 'cat1abcd', name: 'P' + n, price: 100 })) }
  assert.equal(sanitizeRestaurantInput(proLimit, { ...base(), plan: 'pro' }).products.length, 40)
  const proInput = { ...input, products: Array.from({ length: 41 }, (_, n) => ({ categoryId: 'cat1abcd', name: 'P' + n, price: 100 })) }
  assert.throws(() => sanitizeRestaurantInput(proInput, { ...base(), plan: 'pro' }), /até 40 produtos/)
})

test('cleanImage só aceita imagem própria ou https', () => {
  assert.equal(cleanImage('https://exemplo.com/a.jpg'), 'https://exemplo.com/a.jpg')
  assert.equal(cleanImage('http://exemplo.com/a.jpg'), '')
  assert.equal(cleanImage('data:image/png;base64,AAAA'), '')
  assert.equal(cleanImage('/api/img/../../etc'), '')
})

test('fotos do Open Food Facts aceitam apenas URLs oficiais de produtos', () => {
  assert.equal(isOpenFoodFactsImage('https://images.openfoodfacts.org/images/products/327/408/000/5003/front_pt.1.400.jpg'), true)
  assert.equal(isOpenFoodFactsImage('https://images.openfoodfacts.org.example.com/images/products/a.jpg'), false)
  assert.equal(isOpenFoodFactsImage('https://images.openfoodfacts.org@evil.example/images/products/a.jpg'), false)
  assert.equal(isOpenFoodFactsImage('http://images.openfoodfacts.org/images/products/a.jpg'), false)
  assert.equal(isOpenFoodFactsImage('https://images.openfoodfacts.org/outro/a.jpg'), false)
})

test('visão pública não vaza dados do dono', () => {
  const pub = toPublicView({ ...base(), ownerId: 'segredo' }) as Record<string, unknown>
  assert.equal('ownerId' in pub, false)
  assert.equal('plan' in pub, false)
})

test('cardápios usam a cor padrão sem alterar a cor salva', () => {
  for (const plan of ['free', 'pro'] as const) {
    const restaurant = { ...base(), plan, color: '#123456' }
    assert.equal(toPublicView(restaurant).color, '#b93e48')
    assert.equal(restaurant.color, '#123456')
  }
})

test('produtos além do limite gratuito ficam salvos e ocultos na visão pública', () => {
  const products = Array.from({ length: 12 }, (_, n) => ({
    id: `p${n}abcdef`, categoryId: 'c1', name: `Produto ${n}`, description: '',
    price: 100, image: '', available: true,
  }))
  const free = toPublicView({ ...base(), plan: 'free', products })
  assert.equal(free.products.length, 10)
  assert.equal(free.products[9].id, products[9].id)
  assert.equal(free.products.some((product) => product.id === products[10].id), false)
  assert.equal(products.length, 12)

  const pro = toPublicView({ ...base(), plan: 'pro', products })
  assert.equal(pro.products.length, 12)

  const freeWithUnavailable = toPublicView({ ...base(), plan: 'free', products: [
    { ...products[0], available: false }, ...products.slice(1),
  ] })
  assert.equal(freeWithUnavailable.products.length, 10)
  assert.equal(freeWithUnavailable.products[9].id, products[10].id)

  const unavailable = toPublicView({ ...base(), plan: 'pro', products: [
    ...products,
    { id: 'p11abcde', categoryId: 'c1', name: 'Indisponível', description: '', price: 100, image: '', available: false },
  ] })
  assert.equal(unavailable.products.length, 12)
  assert.equal(unavailable.products.some((product) => product.name === 'Indisponível'), false)
})

test('restaurantes antigos recebem taxa de entrega e pedido mínimo zero', () => {
  const legacy = JSON.parse(JSON.stringify(base()))
  delete legacy.deliveryFee
  delete legacy.minimumOrder
  const pub = toPublicView(legacy)
  assert.equal(pub.deliveryFee, 0)
  assert.equal(pub.minimumOrder, 0)
  const saved = sanitizeRestaurantInput({ name: legacy.name }, legacy)
  assert.equal(saved.deliveryFee, 0)
  assert.equal(saved.minimumOrder, 0)
})

test('fechamento semanal avisa nos últimos dez minutos no horário de Brasília', () => {
  const closingTimes = emptyClosingTimes()
  closingTimes[1] = '00:05'
  const restaurant = { open: true, closingTimes }
  assert.equal(closingNotice(restaurant, new Date('2026-12-28T02:54:59Z')), null)
  assert.deepEqual(closingNotice(restaurant, new Date('2026-12-28T02:55:00Z')), { time: '00:05', minutes: 10 })
  assert.deepEqual(closingNotice(restaurant, new Date('2026-12-28T03:04:59Z')), { time: '00:05', minutes: 1 })
  assert.equal(closingNotice(restaurant, new Date('2026-12-28T03:05:00Z')), null)
  assert.equal(closingNotice({ ...restaurant, open: false }, new Date('2026-12-28T02:58:00Z')), null)
  assert.equal(closingNotice({ open: true }, new Date('2026-12-28T02:58:00Z')), null)
  const sunday = emptyClosingTimes()
  sunday[0] = '00:05'
  assert.deepEqual(closingNotice({ open: true, closingTimes: sunday }, new Date('2026-12-27T02:55:00Z')), { time: '00:05', minutes: 10 })
  closingTimes[1] = '10:00'
  assert.deepEqual(closingNotice(restaurant, new Date('2026-12-28T12:50:00Z')), { time: '10:00', minutes: 10 })
})

test('horários semanais são validados, preservados e expostos ao cardápio', () => {
  const current = base()
  const closingTimes = emptyClosingTimes()
  closingTimes[0] = '23:30'
  const saved = sanitizeRestaurantInput({ name: current.name, closingTimes }, current)
  assert.deepEqual(saved.closingTimes, closingTimes)
  assert.deepEqual(toPublicView(saved).closingTimes, closingTimes)
  assert.deepEqual(sanitizeRestaurantInput({ name: current.name }, saved).closingTimes, closingTimes)
  assert.deepEqual(sanitizeRestaurantInput({ name: current.name }, current).closingTimes, emptyClosingTimes())
  assert.throws(() => sanitizeRestaurantInput({ name: current.name, closingTimes: ['25:00'] }, current), ValidationError)
  assert.throws(() => sanitizeRestaurantInput({ name: current.name, closingTimes: ['', '', '', '', '', '', '24:00'] }, current), ValidationError)
})

test('carrinho em memória é preservado entre páginas quando o armazenamento falha', () => {
  const g = globalThis as any
  const names = ['useState', 'onMounted', 'watch', 'localStorage']
  const original = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(g, name)]))
  const state = new Map<string, { value: unknown }>()
  const mounted: (() => void)[] = []
  try {
    g.useState = (key: string, initial: () => unknown) => {
      if (!state.has(key)) state.set(key, { value: initial() })
      return state.get(key)
    }
    g.onMounted = (fn: () => void) => mounted.push(fn)
    g.watch = () => {}
    Object.defineProperty(g, 'localStorage', { configurable: true, get: () => { throw new Error('indisponível') } })

    const menuCart = useCart('restaurante')
    mounted.shift()!()
    menuCart.add('produto')
    const detailCart = useCart('restaurante')
    mounted.shift()!()
    assert.equal(detailCart.qtyOf('produto'), 1)
    detailCart.add('produto')
    detailCart.add('outro')
    menuCart.removeSubmitted([{ productId: 'produto', qty: 1, note: '' }])
    assert.equal(detailCart.qtyOf('produto'), 1)
    assert.equal(detailCart.qtyOf('outro'), 1)
  } finally {
    for (const [name, descriptor] of original) {
      if (descriptor) Object.defineProperty(g, name, descriptor)
      else delete g[name]
    }
  }
})

test('histórico guarda apenas dados necessários e prepara repetição com cardápio atual', () => {
  const product = { id: 'prod0001', categoryId: 'cat00001', name: 'Combo', description: '', price: 2000, image: '', available: true, extras: [{ id: 'extra001', name: 'Queijo', price: 300 }, { id: 'extra002', name: 'Molho', price: 100 }] }
  const other = { ...product, id: 'prod0002', name: 'Outro', extras: [] }
  const restaurant = { ...base(), plan: 'pro' as const, products: [product, other] }
  const request = {
    id: 'a'.repeat(32), paymentMethod: 'combinar',
    customer: { name: 'Cliente privado', phone: '34999990000', mode: 'retirada', address: '', table: '', notes: 'Observação privada' },
    items: [
      { productId: product.id, qty: 2, note: 'Sem cebola', extraIds: ['extra001', 'extra002'], expectedPrice: 2000, expectedExtras: product.extras.map(({ id, price }) => ({ id, price })) },
      { productId: other.id, qty: 1, note: '', extraIds: [], expectedPrice: 2000 },
    ],
    expectedTotal: 6800,
  }
  const entry = historyEntryFromReceipt(orderReceipt(createOrder(request, restaurant, 'fingerprint')))
  const saved = JSON.stringify(entry)
  assert.doesNotMatch(saved, /Cliente privado|34999990000|Observação privada|Sem cebola/)
  assert.deepEqual(parseOrderHistory(JSON.stringify([entry])), [entry])
  const extraFields = [{ ...entry, customer: 'Nome privado', items: [{ ...entry.items[0], note: 'Observação privada' }, ...entry.items.slice(1)] }]
  assert.deepEqual(parseOrderHistory(JSON.stringify(extraFields)), [entry])
  assert.throws(() => parseOrderHistory('inválido'))
  assert.throws(() => parseOrderHistory(JSON.stringify([{ ...entry, items: [{ ...entry.items[0], qty: 100 }] }])))

  const updated = { ...product, name: 'Combo novo', price: 2500, extras: [{ ...product.extras[0], name: 'Queijo especial' }] }
  const prepared = prepareRepeatOrder(entry, [updated])
  assert.deepEqual(prepared.items, [{ productId: product.id, qty: 2, note: '', extraIds: ['extra001'] }])
  assert.deepEqual(prepared.unavailableProducts, ['Outro'])
  assert.deepEqual(prepared.unavailableExtras, ['Combo: Molho'])
  assert.deepEqual(prepared.changedPrices, ['Combo novo'])
  assert.deepEqual(prepared.changedNames, ['Combo → Combo novo', 'Queijo → Queijo especial'])
  assert.deepEqual(prepareRepeatOrder(entry, []).items, [])
})

test('histórico é limitado, isolado por restaurante e informa falhas de armazenamento', () => {
  const g = globalThis as any
  const names = ['ref', 'onMounted', 'localStorage']
  const original = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(g, name)]))
  const store = new Map<string, string>()
  const mounted: (() => void)[] = []
  let blocked = false
  try {
    g.ref = (value: unknown) => ({ value })
    g.onMounted = (fn: () => void) => mounted.push(fn)
    Object.defineProperty(g, 'localStorage', { configurable: true, value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { if (blocked) throw new Error('indisponível'); store.set(key, value) },
      removeItem: (key: string) => { store.delete(key) },
    } })
    const history = useOrderHistory('primeiro')
    mounted.shift()!()
    const receipt = orderReceipt(createOrder({
      id: 'a'.repeat(32), paymentMethod: 'combinar',
      customer: { name: 'Ana', phone: '34999990000', mode: 'retirada', address: '', table: '', notes: '' },
      items: [{ productId: 'prod0001', qty: 1, note: '', expectedPrice: 100 }], expectedTotal: 100,
    }, { ...base(), products: [{ id: 'prod0001', categoryId: 'cat00001', name: 'Item', description: '', price: 100, image: '', available: true }] }, 'fingerprint'))
    assert.equal(history.rememberOrder(receipt), true)
    assert.equal(history.rememberOrder(receipt), true)
    assert.equal(history.entries.value.length, 1)
    for (let n = 0; n < 21; n++) assert.equal(history.rememberOrder({ ...receipt, id: n.toString(16).padStart(32, '0') }), true)
    assert.equal(history.entries.value.length, 20)
    const other = useOrderHistory('segundo')
    mounted.shift()!()
    assert.equal(other.entries.value.length, 0)
    const firstId = history.entries.value[0].id
    assert.equal(history.removeOrder(firstId), true)
    assert.equal(history.entries.value.some((entry) => entry.id === firstId), false)
    store.set('cardapio-history:primeiro', 'inválido')
    assert.equal(history.rememberOrder(receipt), false)
    assert.equal(store.get('cardapio-history:primeiro'), 'inválido')
    assert.ok(history.historyError.value)
    assert.equal(history.clearHistory(), true)
    blocked = true
    assert.equal(history.rememberOrder(receipt), false)
    assert.ok(history.historyError.value)
    assert.equal(history.entries.value.length, 0)
  } finally {
    for (const [name, descriptor] of original) {
      if (descriptor) Object.defineProperty(g, name, descriptor)
      else delete g[name]
    }
  }
})

test('mensagem do WhatsApp e total', () => {
  const r = { name: 'Pizzaria', deliveryFee: 700, products: [
    { id: 'a', categoryId: 'c', name: 'X-Burger', description: '', price: 2000, image: '', available: true },
    { id: 'b', categoryId: 'c', name: 'Coca', description: '', price: 800, image: '', available: true },
    { id: 'c', categoryId: 'c', name: 'Esgotado', description: '', price: 999, image: '', available: false },
  ] }
  const items = [{ productId: 'a', qty: 2, note: 'sem cebola' }, { productId: 'b', qty: 1, note: '' }, { productId: 'c', qty: 3, note: '' }, { productId: 'zz', qty: 1, note: '' }]
  assert.equal(cartTotal(r, items), 4800)
  const msg = buildOrderMessage(r, items, { name: 'Ana', mode: 'entrega', address: 'Rua A, 10', table: '', notes: 'Troco p/ 50' })
  assert.match(msg, /\*Novo pedido - Pizzaria\*/)
  assert.match(msg, /Cliente: Ana/)
  assert.match(msg, /Entrega: Rua A, 10/)
  assert.match(msg, /2x X-Burger - R\$ 40,00/)
  assert.match(msg, /obs: sem cebola/)
  assert.match(msg, /1x Coca - R\$ 8,00/)
  assert.doesNotMatch(msg, /Esgotado/)
  assert.match(msg, /Subtotal: R\$ 48,00/)
  assert.match(msg, /Taxa de entrega: R\$ 7,00/)
  assert.match(msg, /\*Total: R\$ 55,00\*/)
  assert.match(msg, /Observações: Troco p\/ 50/)
  const pickup = buildOrderMessage(r, items, { name: 'Ana', mode: 'retirada', address: '', table: '', notes: '' })
  assert.doesNotMatch(pickup, /Taxa de entrega/)
  assert.match(pickup, /\*Total: R\$ 48,00\*/)
  const url = buildWhatsAppUrl('5534999990000', msg)
  assert.ok(url.startsWith('https://wa.me/5534999990000?text='))
  assert.ok(!url.includes('\n'))
})

test('mensagem de status usa o telefone do cliente e a situação salva', () => {
  const order = { id: 'abcdef12'.repeat(4), restaurantName: 'Café & Cia', customer: { name: 'Ana', phone: '(34) 99999-0000', mode: 'retirada' as const, address: '', table: '', notes: '' } }
  for (const status of Object.keys(ORDER_STATUSES)) {
    const url = orderStatusWhatsAppUrl({ ...order, status: status as OrderStatus })
    assert.ok(url)
    const parsed = new URL(url)
    assert.equal(parsed.pathname, '/5534999990000')
    assert.equal(parsed.searchParams.get('text'), `Olá! Aqui é Café & Cia. Seu pedido #ABCDEF12 está com o status: ${orderStatusLabel(status as OrderStatus, 'retirada')}.`)
  }
  assert.equal(orderStatusWhatsAppUrl({ ...order, status: 'novo', customer: { ...order.customer, phone: '' } }), null)
  assert.equal(orderStatusWhatsAppUrl({ ...order, status: 'novo', customer: { ...order.customer, phone: '123' } }), null)
})

test('situação pronta respeita a modalidade sem indicar despacho automaticamente', () => {
  assert.equal(orderStatusLabel('novo'), 'Pedido recebido')
  assert.equal(orderStatusLabel('preparo'), 'Pedido em preparo')
  assert.equal(orderStatusLabel('pronto', 'retirada'), 'Pronto para retirada')
  assert.equal(orderStatusLabel('pronto', 'entrega'), 'Pronto para entrega')
  assert.equal(orderStatusLabel('pronto', 'mesa'), 'Pronto para servir')
  assert.equal(orderStatusLabel('pronto'), 'Pedido pronto')
  assert.equal(orderStatusLabel('saiu_entrega', 'entrega'), 'Saiu para entrega')
})

test('adicionais Pro são validados, calculados e preservados ao voltar ao grátis', () => {
  const product = { id: 'prod0001', categoryId: 'cat00001', name: 'Combo', description: '', price: 2000, image: '', available: true, extras: [{ id: 'extra001', name: 'Queijo', price: 300 }] }
  const pro = { ...base(), plan: 'pro' as const, categories: [{ id: 'cat00001', name: 'Lanches' }], products: [product] }
  const saved = sanitizeRestaurantInput(pro, pro)
  assert.deepEqual(saved.products[0].extras, product.extras)
  const free = sanitizeRestaurantInput({ ...saved, products: [{ ...product, extras: [{ id: 'fake0001', name: 'Fraude', price: 1 }] }] }, { ...saved, plan: 'free' })
  assert.deepEqual(free.products[0].extras, product.extras)
  assert.deepEqual(toPublicView(free).products[0].extras, [])
  const item = { productId: product.id, qty: 2, note: '', extraIds: ['extra001'], expectedPrice: 2000, expectedExtras: [{ id: 'extra001', price: 300 }] }
  const request = { id: 'a'.repeat(32), customer: { name: 'Ana', phone: '34999990000', mode: 'retirada', address: '', table: '', notes: '' }, paymentMethod: 'combinar', items: [item], expectedTotal: 4600 }
  assert.equal(cartTotal(toPublicView(pro), [item]), 4600)
  const order = createOrder(request, pro, 'fingerprint')
  assert.equal(order.total, 4600)
  const trackingUrl = `https://cardapie.test${orderTrackingPath(pro.slug, order.id)}`
  const message = orderWhatsAppMessage(orderReceipt(order), trackingUrl)
  assert.match(message, /Queijo/)
  assert.ok(message.includes(`Acompanhe o pedido: ${trackingUrl}`))
  assert.equal(new URL(buildWhatsAppUrl('5534999990000', message)).searchParams.get('text'), message)
  assert.throws(() => createOrder({ ...request, items: [{ ...item, expectedExtras: [{ id: 'extra001', price: 1 }] }] }, pro, ''), /adicionais mudaram/)
  assert.throws(() => createOrder(request, free, ''), /adicionais mudaram/)
  assert.throws(() => createOrder({ ...request, items: [{ ...item, extraIds: ['extra001', 'extra001'] }] }, pro, ''), /Adicionais inválidos/)
})

test('filtro da tabela conta cancelados sem somá-los ao total', () => {
  const orders = [
    { id: 'a', createdAt: 1, customerName: 'Ana', status: 'novo' as const, total: 2500, items: [] },
    { id: 'b', createdAt: 2, customerName: 'Bia', status: 'cancelado' as const, total: 1800, items: [] },
    { id: 'c', createdAt: 3, customerName: 'Cris', status: 'concluido' as const, total: 3500, items: [] },
  ]
  assert.deepEqual(filterReportOrders(orders, ''), { orders, count: 3, total: 6000 })
  assert.deepEqual(filterReportOrders(orders, 'cancelado'), { orders: [orders[1]], count: 1, total: 0 })
  assert.deepEqual(filterReportOrders(orders, 'preparo'), { orders: [], count: 0, total: 0 })
})

test('relatório exclui cancelados e separa valores pagos', () => {
  const items = [{ productId: 'a', name: 'Combo', price: 1200, qty: 2, note: '' }]
  const report = summarizeOrders([
    { status: 'novo', total: 2500, paymentStatus: 'pendente', items },
    { status: 'concluido', total: 1200, paymentStatus: 'pago', items: [{ ...items[0], qty: 1 }] },
    { status: 'cancelado', total: 9000, paymentStatus: 'pago', items },
  ])
  assert.deepEqual(report, { count: 2, total: 3700, paid: 1200, average: 1850, products: [{ name: 'Combo', quantity: 3 }] })
  assert.equal(summarizeOrders([]).average, 0)
})

test('situações do relatório incluem cancelados e categorias sem pedidos', () => {
  const statuses = summarizeOrderStatuses([{ status: 'novo' }, { status: 'novo' }, { status: 'cancelado' }])
  assert.deepEqual(statuses.map(({ status, count }) => [status, count]), [
    ['novo', 2], ['preparo', 0], ['pronto', 0], ['saiu_entrega', 0], ['concluido', 0], ['cancelado', 1],
  ])
  assert.ok(summarizeOrderStatuses([]).every(({ count }) => count === 0))
})

test('relatório separa taxas de entrega pagas no período', () => {
  const now = new Date('2027-01-10T15:00:00.000Z').getTime()
  const since = new Date('2027-01-01T03:00:00.000Z').getTime()
  const until = new Date('2027-01-31T02:59:59.000Z').getTime()
  const payments = [
    { status: 'concluido', total: 2500, deliveryFee: 800, paymentStatus: 'pago', paymentMethod: 'pix', paidAt: now, createdAt: now },
    { status: 'novo', total: 1000, deliveryFee: 0, paymentStatus: 'pago', paymentMethod: 'combinar', paidAt: now, createdAt: now },
    { status: 'cancelado', total: 3000, deliveryFee: 800, paymentStatus: 'pago', paymentMethod: 'pix', paidAt: now, createdAt: now },
  ] as any
  assert.deepEqual(summarizePayments(payments, since, until), { revenue: 3500, deliveryRevenue: 800, deliveryCount: 1, legacyPayments: 0 })
})

test('gráfico financeiro agrega recebimentos e despesas por semana e mês', () => {
  const since = new Date('2027-01-01T03:00:00.000Z').getTime()
  const until = new Date('2027-02-28T02:59:59.000Z').getTime()
  const orders = [
    { status: 'concluido', total: 1500, paymentStatus: 'pago', createdAt: new Date('2027-01-04T15:00:00.000Z').getTime(), paidAt: new Date('2027-01-04T15:00:00.000Z').getTime() },
    { status: 'cancelado', total: 9000, paymentStatus: 'pago', createdAt: new Date('2027-01-10T15:00:00.000Z').getTime(), paidAt: new Date('2027-01-10T15:00:00.000Z').getTime() },
  ]
  const expenses: Expense[] = [
    { id: 'e1', description: 'Energia', amount: 400, date: '2027-01-05', occurredAt: new Date('2027-01-05T03:00:00.000Z').getTime() },
    { id: 'e2', description: 'Fornecedor', amount: 800, date: '2027-02-10', occurredAt: new Date('2027-02-10T03:00:00.000Z').getTime() },
  ]
  const weekly = summarizeFinanceChart(orders, expenses, since, until, 'weekly')
  const january = weekly.find((point) => point.key === '2027-01-04')
  assert.equal(january?.revenue, 1500)
  assert.equal(january?.expenses, 400)
  const monthly = summarizeFinanceChart(orders, expenses, since, until, 'monthly')
  assert.deepEqual(monthly.map(({ label, revenue, expenses: expenseTotal }) => ({ label, revenue, expenses: expenseTotal })), [
    { label: 'jan.', revenue: 1500, expenses: 400 },
    { label: 'fev.', revenue: 0, expenses: 800 },
  ])
})

