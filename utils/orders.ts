import { buildWhatsAppUrl, formatBrl, normalizePhone, ValidationError, type CartItem, type Customer, type ProductExtra, type Restaurant } from './menu'
import { normalizeCouponCode, type Coupon } from './coupons'
import { availablePaymentMethods, isConfigurablePaymentMethod, paymentMethodLabel, type PaymentMethod } from './payments'

export const ORDER_STATUSES = {
  novo: 'Pedido recebido',
  preparo: 'Pedido em preparo',
  pronto: 'Pedido pronto',
  saiu_entrega: 'Saiu para entrega',
  concluido: 'Pedido concluído',
  cancelado: 'Pedido cancelado',
} as const
export type OrderStatus = keyof typeof ORDER_STATUSES
export type PaymentStatus = 'pendente' | 'pago'

export function orderStatusLabel(status: OrderStatus, mode?: Customer['mode']): string {
  if (status === 'pronto') {
    if (mode === 'retirada') return 'Pronto para retirada'
    if (mode === 'entrega') return 'Pronto para entrega'
    if (mode === 'mesa') return 'Pronto para servir'
  }
  return ORDER_STATUSES[status]
}

export interface OrderRequest {
  id: string
  customer: Customer
  items: (CartItem & { expectedPrice: number; expectedExtras?: { id: string; price: number }[] })[]
  expectedTotal: number
  paymentMethod: PaymentMethod
  couponCode?: string
}

export interface OrderItem {
  productId: string
  name: string
  price: number
  qty: number
  note: string
  image?: string
  extras?: ProductExtra[]
}

export interface Order {
  id: string
  restaurantId: string
  restaurantName: string
  customer: Customer
  items: OrderItem[]
  subtotal: number
  deliveryFee: number
  total: number
  couponCode?: string
  discount?: number
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  status: OrderStatus
  stockAllocations?: { productId: string; qty: number }[]
  paidAt?: number
  pixKey: string
  whatsapp: string
  createdAt: number
  requestFingerprint: string
}

export type OrderReceipt = Omit<Order, 'restaurantId' | 'requestFingerprint' | 'stockAllocations'>

export function orderReceipt(order: Order): OrderReceipt {
  const { restaurantId, requestFingerprint, stockAllocations, ...receipt } = order
  return receipt
}

export class OrderConflict extends Error {}

const text = (value: unknown, max: number, label: string) => {
  if (typeof value !== 'string' || value.length > max) throw new ValidationError(`${label} inválido.`)
  return value.trim()
}

export function createOrder(input: unknown, restaurant: Restaurant, fingerprint: string, coupon?: Coupon): Order {
  if (!input || typeof input !== 'object') throw new ValidationError('Pedido inválido.')
  const data = input as Record<string, unknown>
  if (typeof data.id !== 'string' || !/^[a-f0-9]{32}$/.test(data.id)) throw new ValidationError('Identificador do pedido inválido.')
  if (!data.customer || typeof data.customer !== 'object') throw new ValidationError('Informe os dados do cliente.')
  const c = data.customer as Record<string, unknown>
  const name = text(c.name, 60, 'Nome')
  if (!name) throw new ValidationError('Informe seu nome.')
  const rawPhone = c.phone === undefined ? '' : text(c.phone, 25, 'Telefone')
  if (!rawPhone) throw new ValidationError('Informe seu telefone para contato.')
  const phone = normalizePhone(rawPhone)
  if (!phone) throw new ValidationError('Telefone inválido. Use DDD + número.')
  const email = c.email === undefined ? '' : text(c.email, 120, 'E-mail')
  if (data.paymentMethod === 'pix' && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError('E-mail inválido.')
  }
  if (c.mode !== 'retirada' && c.mode !== 'entrega' && c.mode !== 'mesa') throw new ValidationError('Escolha uma modalidade de entrega.')
  const address = text(c.address, 160, 'Endereço')
  const table = text(c.table, 10, 'Número da mesa')
  const notes = text(c.notes, 160, 'Observação')
  if (c.mode === 'entrega' && !address) throw new ValidationError('Informe o endereço de entrega.')
  if (c.mode === 'mesa' && !table) throw new ValidationError('Informe o número da mesa.')
  if (data.paymentMethod !== 'sem_pagamento' && !isConfigurablePaymentMethod(data.paymentMethod)) throw new ValidationError('Escolha uma forma de pagamento.')
  if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 100) throw new ValidationError('O pedido deve conter de 1 a 100 itens diferentes.')
  const products = new Map(restaurant.products.map((p) => [p.id, p]))
  const seen = new Set<string>()
  const items: OrderItem[] = data.items.map((raw: unknown) => {
    if (!raw || typeof raw !== 'object') throw new ValidationError('Item inválido.')
    const item = raw as Record<string, unknown>
    if (typeof item.productId !== 'string' || seen.has(item.productId)) throw new ValidationError('Item inválido ou duplicado.')
    seen.add(item.productId)
    if (typeof item.qty !== 'number' || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) throw new ValidationError('Quantidade inválida.')
    const product = products.get(item.productId)
    if (!product || !product.available) throw new OrderConflict('Um produto não está mais disponível. Selecione "Editar pedido" e atualize o cardápio.')
    if (item.expectedPrice !== product.price) throw new OrderConflict('Os preços mudaram. Selecione "Editar pedido" e atualize o cardápio.')
    const extraIds = item.extraIds === undefined ? [] : item.extraIds
    if (!Array.isArray(extraIds) || extraIds.length > 20 || extraIds.some((id) => typeof id !== 'string') || new Set(extraIds).size !== extraIds.length) {
      throw new ValidationError('Adicionais inválidos.')
    }
    const availableExtras = restaurant.plan === 'pro' ? (product.extras || []) : []
    const extras = extraIds.map((id) => {
      const extra = availableExtras.find((candidate) => candidate.id === id)
      const expected = Array.isArray(item.expectedExtras) ? item.expectedExtras.find((candidate: unknown) =>
        !!candidate && typeof candidate === 'object' && 'id' in candidate && candidate.id === id) : undefined
      if (!extra || !expected || expected.price !== extra.price) throw new OrderConflict('Os adicionais mudaram. Selecione "Editar pedido" e atualize o cardápio.')
      return extra
    })
    const price = product.price + extras.reduce((sum, extra) => sum + extra.price, 0)
    return { productId: product.id, name: product.name, price, qty: item.qty, note: text(item.note, 120, 'Observação do item'), image: product.image || '', ...(extras.length ? { extras } : {}) }
  })
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
  const minimum = restaurant.minimumOrder || 0
  if (subtotal < minimum) throw new OrderConflict(`Pedido mínimo de ${formatBrl(minimum)}.`)
  const deliveryFee = c.mode === 'entrega' ? (restaurant.deliveryFee || 0) : 0
  const couponCode = data.couponCode === undefined ? undefined : normalizeCouponCode(data.couponCode)
  if (couponCode && (!coupon || coupon.code !== couponCode || coupon.usedBy)) throw new OrderConflict('Cupom inválido ou já utilizado.')
  const discount = couponCode && coupon ? Math.min(coupon.amount, subtotal + deliveryFee) : 0
  const total = subtotal + deliveryFee - discount
  if (data.paymentMethod === 'pix' && total <= 0) throw new ValidationError('O valor do Pix deve ser maior que zero.')
  if (data.paymentMethod === 'sem_pagamento') {
    if (total !== 0) throw new ValidationError('Esta opção só está disponível para pedidos sem valor a pagar.')
  } else if (!availablePaymentMethods(restaurant).includes(data.paymentMethod)) {
    throw new OrderConflict('A forma de pagamento escolhida não está disponível. Atualize o cardápio.')
  }
  if (!Number.isSafeInteger(data.expectedTotal) || data.expectedTotal !== total) {
    throw new OrderConflict('Os valores mudaram. Selecione "Editar pedido" e atualize o cardápio.')
  }
  return {
    id: data.id, restaurantId: restaurant.id, restaurantName: restaurant.name,
    customer: { name, phone, ...(email ? { email } : {}), mode: c.mode, address: c.mode === 'entrega' ? address : '', table: c.mode === 'mesa' ? table : '', notes },
    items, subtotal, deliveryFee, total, paymentMethod: data.paymentMethod, paymentStatus: 'pendente',
    ...(couponCode ? { couponCode, discount } : {}),
    status: 'novo', pixKey: data.paymentMethod === 'pix' ? (restaurant.pixKey ?? '') : '',
    whatsapp: restaurant.whatsapp ?? '', createdAt: Date.now(), requestFingerprint: fingerprint,
  }
}

export function orderTrackingPath(slug: string, id: string): string {
  return `/${encodeURIComponent(slug)}/pedido/${encodeURIComponent(id)}`
}

export function orderWhatsAppMessage(order: OrderReceipt, trackingUrl: string): string {
  const lines = [`*Pedido ${order.id.slice(0, 8).toUpperCase()} - ${order.restaurantName}*`, '', `Cliente: ${order.customer.name}`]
  if (order.customer.phone) lines.push(`Telefone: ${order.customer.phone}`)
  if (order.customer.mode === 'entrega') lines.push(`Entrega: ${order.customer.address}`)
  else if (order.customer.mode === 'mesa') lines.push(`Mesa: ${order.customer.table}`)
  else lines.push('Retirada no local')
  lines.push('')
  for (const item of order.items) {
    lines.push(`${item.qty}x ${item.name} - ${formatBrl(item.price * item.qty)}`)
    for (const extra of item.extras || []) lines.push(`   + ${extra.name} (${formatBrl(extra.price)} por unidade)`)
    if (item.note) lines.push(`   obs: ${item.note}`)
  }
  if (order.deliveryFee) lines.push(`Taxa de entrega: ${formatBrl(order.deliveryFee)}`)
  if (order.discount) lines.push(`Desconto do cupom: -${formatBrl(order.discount)}`)
  lines.push(`*Total: ${formatBrl(order.total)}*`)
  lines.push(`Pagamento: ${paymentMethodLabel(order.paymentMethod)}${order.paymentMethod === 'pix' ? ' (confirmar com o restaurante)' : ''}`)
  if (order.customer.notes) lines.push(`Observações: ${order.customer.notes}`)
  lines.push('', `Acompanhe o pedido: ${trackingUrl}`)
  return lines.join('\n')
}

export function orderStatusWhatsAppUrl(order: Pick<OrderReceipt, 'id' | 'restaurantName' | 'customer' | 'status'>): string | null {
  const phone = order.customer.phone ? normalizePhone(order.customer.phone) : ''
  if (!phone) return null
  const message = `Olá! Aqui é ${order.restaurantName}. Seu pedido #${order.id.slice(0, 8).toUpperCase()} está com o status: ${orderStatusLabel(order.status, order.customer.mode)}.`
  return buildWhatsAppUrl(phone, message)
}
