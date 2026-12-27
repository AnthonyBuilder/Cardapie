import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  slugify, normalizePhone, formatBrl, parsePrice, priceToInput, sanitizeRestaurantInput, toPublicView,
  buildOrderMessage, buildWhatsAppUrl, cartTotal, ValidationError, cleanImage,
  type Restaurant,
} from '../utils/menu.ts'
import { useCart } from '../composables/useCart.ts'
import { ORDER_STATUSES, orderStatusWhatsAppUrl, type OrderStatus } from '../utils/orders.ts'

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

test('sanitize: limite de produtos do plano grátis', () => {
  const products = Array.from({ length: 8 }, (_, n) => ({ categoryId: 'cat1abcd', name: 'P' + n, price: 100 }))
  const input = { name: 'A', categories: [{ id: 'cat1abcd', name: 'C' }], products }
  assert.throws(() => sanitizeRestaurantInput(input, base()), /até 7 produtos/)
  assert.doesNotThrow(() => sanitizeRestaurantInput(input, { ...base(), plan: 'pro' }))

  const proInput = { ...input, products: Array.from({ length: 41 }, (_, n) => ({ categoryId: 'cat1abcd', name: 'P' + n, price: 100 })) }
  assert.throws(() => sanitizeRestaurantInput(proInput, { ...base(), plan: 'pro' }), /até 40 produtos/)
})

test('cleanImage só aceita imagem própria ou https', () => {
  assert.equal(cleanImage('https://exemplo.com/a.jpg'), 'https://exemplo.com/a.jpg')
  assert.equal(cleanImage('http://exemplo.com/a.jpg'), '')
  assert.equal(cleanImage('data:image/png;base64,AAAA'), '')
  assert.equal(cleanImage('/api/img/../../etc'), '')
})

test('visão pública não vaza dados do dono', () => {
  const pub = toPublicView({ ...base(), ownerId: 'segredo' }) as Record<string, unknown>
  assert.equal('ownerId' in pub, false)
  assert.equal('plan' in pub, false)
})

test('produtos além do limite gratuito ficam salvos e ocultos na visão pública', () => {
  const products = Array.from({ length: 10 }, (_, n) => ({
    id: `p${n}abcdef`, categoryId: 'c1', name: `Produto ${n}`, description: '',
    price: 100, image: '', available: true,
  }))
  const free = toPublicView({ ...base(), plan: 'free', products })
  assert.equal(free.products.length, 7)

  const pro = toPublicView({ ...base(), plan: 'pro', products })
  assert.equal(pro.products.length, 10)

  const unavailable = toPublicView({ ...base(), plan: 'pro', products: [
    ...products,
    { id: 'p11abcde', categoryId: 'c1', name: 'Indisponível', description: '', price: 100, image: '', available: false },
  ] })
  assert.equal(unavailable.products.length, 10)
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
  for (const [status, label] of Object.entries(ORDER_STATUSES)) {
    const url = orderStatusWhatsAppUrl({ ...order, status: status as OrderStatus })
    assert.ok(url)
    const parsed = new URL(url)
    assert.equal(parsed.pathname, '/5534999990000')
    assert.equal(parsed.searchParams.get('text'), `Olá! Aqui é Café & Cia. Seu pedido #ABCDEF12 está com o status: ${label}.`)
  }
  assert.equal(orderStatusWhatsAppUrl({ ...order, status: 'novo', customer: { ...order.customer, phone: '' } }), null)
  assert.equal(orderStatusWhatsAppUrl({ ...order, status: 'novo', customer: { ...order.customer, phone: '123' } }), null)
})

