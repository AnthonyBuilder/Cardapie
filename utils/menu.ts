// Lógica compartilhada entre servidor e páginas (sem dependências, testável no Node).
import { emptyClosingTimes, validClosingTimes } from './closing'
import { availablePaymentMethods, isConfigurablePaymentMethod, type ConfigurablePaymentMethod } from './payments'

export const RESERVED_SLUGS = [
  'api', '_nuxt', 'entrar', 'painel', 'admin', 'app', 'www', 'login', 'cadastro', 'planos',
  'sobre', 'termos', 'privacidade', 'assets', 'favicon.ico', 'robots.txt', 'sitemap.xml', '__nuxt_error',
]

export const PLAN_LIMITS = {
  free: { products: 10 },
  pro: { products: 40 },
} as const
export const DEFAULT_BRAND_COLOR = '#b93e48'
export type PlanId = keyof typeof PLAN_LIMITS

export interface Category { id: string; name: string }
export interface ProductExtra { id: string; name: string; price: number }
export interface Product {
  id: string
  categoryId: string
  name: string
  description: string
  price: number // centavos
  image: string
  available: boolean
  stock?: number
  stockUnlimited?: boolean
  extras?: ProductExtra[]
}
export interface Restaurant {
  id: string
  ownerId: string
  slug: string
  name: string
  description: string
  whatsapp: string // só dígitos, com 55
  address: string
  hours: string
  closingTimes?: string[]
  deliveryFee: number // centavos
  minimumOrder: number // centavos
  pixKey: string
  paymentMethods?: ConfigurablePaymentMethod[]
  color: string
  logo: string
  open: boolean
  plan: PlanId
  categories: Category[]
  products: Product[]
  archivedProducts?: Product[]
  updatedAt: number
}
export type PublicRestaurant = Omit<Restaurant, 'ownerId' | 'plan' | 'id' | 'updatedAt' | 'archivedProducts'>

export function matchesProductSearch(product: Pick<Product, 'name' | 'description'>, query: string): boolean {
  const search = query.trim().toLowerCase()
  return !search || product.name.toLowerCase().includes(search) || product.description.toLowerCase().includes(search)
}

export interface CartItem { productId: string; qty: number; note: string; extraIds?: string[] }
export interface Customer {
  name: string
  phone?: string
  email?: string
  mode: 'retirada' | 'entrega' | 'mesa'
  address: string
  table: string
  notes: string
}

export class ValidationError extends Error {}

export function newId(): string {
  return globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 12)
}

export function slugify(input: string): string {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.includes(slug)
}

// Aceita "(34) 99999-0000", "34999990000", "+55 34 99999-0000". Devolve só dígitos com 55, ou ''.
export function normalizePhone(input: string): string {
  const d = String(input ?? '').replace(/\D/g, '')
  if (d.length === 10 || d.length === 11) return '55' + d
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d
  return ''
}

export function formatBrl(cents: number): string {
  const v = Number.isFinite(cents) ? cents / 100 : 0
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ')
}

// "12,5" -> 1250 | "1.234,56" -> 123456 | "12.50" -> 1250
export function parsePrice(input: string): number {
  let s = String(input ?? '').replace(/[^\d.,]/g, '')
  if (!s) return 0
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  const n = Number.parseFloat(s)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.min(Math.round(n * 100), 1_000_000)
}

export function priceToInput(cents: number): string {
  return (Math.max(0, cents) / 100).toFixed(2).replace('.', ',')
}

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const ID_RE = /^[a-zA-Z0-9_-]{4,40}$/

// Só aceita imagens do próprio sistema (/api/img/...) ou URLs https.
export function cleanImage(v: unknown): string {
  const s = str(v, 300)
  if (/^\/api\/img\/[a-zA-Z0-9]{8,40}$/.test(s)) return s
  if (/^https:\/\/[^\s]{1,280}$/.test(s)) return s
  return ''
}

// Valida e normaliza o que o painel envia. Nunca confia em ownerId/plan/id vindos do cliente.
export function sanitizeRestaurantInput(input: unknown, current: Restaurant): Restaurant {
  if (!input || typeof input !== 'object') throw new ValidationError('Dados inválidos.')
  const i = input as Record<string, unknown>

  const name = str(i.name, 80)
  if (!name) throw new ValidationError('Informe o nome do restaurante.')

  const slug = slugify(str(i.slug, 60) || current.slug)
  if (slug.length < 3) throw new ValidationError('O link do cardápio precisa ter pelo menos 3 letras ou números.')
  if (isReservedSlug(slug)) throw new ValidationError('Esse link é reservado. Escolha outro.')

  const whatsappRaw = str(i.whatsapp, 25)
  const whatsapp = whatsappRaw ? normalizePhone(whatsappRaw) : ''
  if (whatsappRaw && !whatsapp) throw new ValidationError('WhatsApp inválido. Use DDD + número.')

  const color = typeof i.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(i.color) ? i.color : current.color
  const closingTimes = i.closingTimes === undefined ? (current.closingTimes ?? emptyClosingTimes()) : i.closingTimes
  if (!validClosingTimes(closingTimes)) throw new ValidationError('Informe horários de fechamento válidos para cada dia.')
  const pixKey = typeof i.pixKey === 'string' ? str(i.pixKey, 140) : (current.pixKey || '')
  let paymentMethods = current.paymentMethods
  if (i.paymentMethods !== undefined) {
    if (!Array.isArray(i.paymentMethods) || !i.paymentMethods.length ||
      !i.paymentMethods.every(isConfigurablePaymentMethod) || new Set(i.paymentMethods).size !== i.paymentMethods.length) {
      throw new ValidationError('Escolha formas de pagamento válidas e sem duplicatas.')
    }
    paymentMethods = i.paymentMethods
  }
  if (paymentMethods?.includes('pix') && !pixKey) {
    throw new ValidationError('Informe a chave Pix ou desative o Pix nas formas de pagamento.')
  }

  const categories: Category[] = []
  const catIds = new Set<string>()
  for (const raw of Array.isArray(i.categories) ? i.categories.slice(0, 30) : []) {
    const r = (raw ?? {}) as Record<string, unknown>
    const cname = str(r.name, 40)
    if (!cname) continue
    let id = typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : newId()
    if (catIds.has(id)) id = newId()
    catIds.add(id)
    categories.push({ id, name: cname })
  }

  const products: Product[] = []
  const prodIds = new Set<string>()
  for (const raw of Array.isArray(i.products) ? i.products : []) {
    const r = (raw ?? {}) as Record<string, unknown>
    const pname = str(r.name, 80)
    const categoryId = typeof r.categoryId === 'string' ? r.categoryId : ''
    if (!pname || !catIds.has(categoryId)) continue
    let id = typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : newId()
    if (prodIds.has(id)) id = newId()
    prodIds.add(id)
    const price = Number.isFinite(r.price) ? Math.min(Math.max(Math.round(r.price as number), 0), 1_000_000) : 0
    const previous = [...current.products, ...(current.archivedProducts || [])].find((product) => product.id === id)
    let stock: number | undefined
    if (r.stock !== undefined && r.stock !== null && r.stock !== '') {
      if (typeof r.stock !== 'number' || !Number.isSafeInteger(r.stock) || r.stock < 0 || r.stock > 1_000_000) {
        throw new ValidationError('Informe um estoque inteiro entre 0 e 1.000.000.')
      }
      stock = r.stock
    }
    const stockUnlimited = r.stockUnlimited === true || (stock === undefined && previous?.stock !== undefined)
    if (stockUnlimited && stock === undefined) stock = previous?.stock
    let extras = previous?.extras
    if (current.plan === 'pro' && Array.isArray(r.extras)) {
      if (r.extras.length > 20) throw new ValidationError('Cada produto permite até 20 adicionais.')
      const extraIds = new Set<string>()
      extras = r.extras.map((value: unknown) => {
        if (!value || typeof value !== 'object') throw new ValidationError('Adicional inválido.')
        const extra = value as Record<string, unknown>
        const name = str(extra.name, 60)
        if (!name || typeof extra.price !== 'number' || !Number.isSafeInteger(extra.price) || extra.price < 0 || extra.price > 1_000_000) {
          throw new ValidationError('Informe nome e preço válidos para cada adicional.')
        }
        const extraId = typeof extra.id === 'string' && ID_RE.test(extra.id) ? extra.id : newId()
        if (extraIds.has(extraId)) throw new ValidationError('Adicional duplicado.')
        extraIds.add(extraId)
        return { id: extraId, name, price: extra.price }
      })
    }
    products.push({
      id,
      categoryId,
      name: pname,
      description: str(r.description, 300),
      price,
      image: cleanImage(r.image),
      available: r.available !== false,
      ...(stock !== undefined ? { stock } : {}),
      ...(stockUnlimited ? { stockUnlimited: true } : {}),
      ...(extras ? { extras } : {}),
    })
  }

  const limit = PLAN_LIMITS[current.plan].products
  if (products.length > limit) {
    throw new ValidationError(`O plano ${current.plan === 'free' ? 'grátis' : 'atual'} permite até ${limit} produtos.`)
  }

  return {
    id: current.id,
    ownerId: current.ownerId,
    plan: current.plan,
    slug,
    name,
    description: str(i.description, 240),
    whatsapp,
    address: str(i.address, 160),
    hours: str(i.hours, 120),
    closingTimes,
    deliveryFee: typeof i.deliveryFee === 'number'
      ? Math.min(Math.max(Math.round(i.deliveryFee), 0), 1_000_000)
      : (typeof current.deliveryFee === 'number' ? current.deliveryFee : 0),
    minimumOrder: typeof i.minimumOrder === 'number'
      ? Math.min(Math.max(Math.round(i.minimumOrder), 0), 1_000_000)
      : (typeof current.minimumOrder === 'number' ? current.minimumOrder : 0),
    pixKey,
    ...(paymentMethods !== undefined ? { paymentMethods } : {}),
    color,
    logo: cleanImage(i.logo),
    open: i.open !== false,
    categories,
    products,
    archivedProducts: [...(current.archivedProducts || []), ...current.products]
      .filter((product) => !prodIds.has(product.id)),
    updatedAt: Date.now(),
  }
}

export function toPublicView(r: Restaurant): PublicRestaurant {
  const visibleProducts = r.products
    .filter((product) => product.available)
    .slice(0, r.plan === 'pro' ? r.products.length : PLAN_LIMITS.free.products)
  return {
    slug: r.slug, name: r.name, description: r.description, whatsapp: r.whatsapp, address: r.address,
    hours: r.hours, closingTimes: r.closingTimes,
    deliveryFee: typeof r.deliveryFee === 'number' ? r.deliveryFee : 0,
    minimumOrder: typeof r.minimumOrder === 'number' ? r.minimumOrder : 0,
    pixKey: typeof r.pixKey === 'string' ? r.pixKey : '',
    paymentMethods: availablePaymentMethods(r),
    color: DEFAULT_BRAND_COLOR, logo: r.logo, open: r.open, categories: r.categories,
    products: visibleProducts.map(({ stock, stockUnlimited, ...product }) => ({
      ...product,
      available: product.available && (stockUnlimited || stock === undefined || stock > 0),
      ...(r.plan === 'pro' ? {} : { extras: [] }),
    })),
  }
}

export function cartItemPrice(product: Product, item: CartItem): number {
  const selected = new Set(item.extraIds || [])
  return product.price + (product.extras || []).reduce((sum, extra) => sum + (selected.has(extra.id) ? extra.price : 0), 0)
}

export function cartTotal(r: Pick<PublicRestaurant, 'products'>, items: CartItem[]): number {
  const byId = new Map(r.products.map((p) => [p.id, p]))
  let total = 0
  for (const it of items) {
    const p = byId.get(it.productId)
    if (p && p.available) total += cartItemPrice(p, it) * Math.max(0, Math.min(it.qty, 99))
  }
  return total
}

export function buildOrderMessage(
  r: Pick<PublicRestaurant, 'name' | 'products' | 'deliveryFee'>,
  items: CartItem[],
  c: Customer,
): string {
  const byId = new Map(r.products.map((p) => [p.id, p]))
  const lines: string[] = [`*Novo pedido - ${r.name}*`, '']
  lines.push(`Cliente: ${c.name.trim()}`)
  if (c.mode === 'entrega') lines.push(`Entrega: ${c.address.trim()}`)
  else if (c.mode === 'mesa') lines.push(`Mesa: ${c.table.trim()}`)
  else lines.push('Retirada no local')
  lines.push('')
  let total = 0
  for (const it of items) {
    const p = byId.get(it.productId)
    if (!p || !p.available) continue
    const qty = Math.max(1, Math.min(it.qty, 99))
    total += p.price * qty
    lines.push(`${qty}x ${p.name} - ${formatBrl(p.price * qty)}`)
    if (it.note?.trim()) lines.push(`   obs: ${it.note.trim()}`)
  }
  lines.push('')
  const delivery = c.mode === 'entrega' ? r.deliveryFee : 0
  if (delivery > 0) {
    lines.push(`Subtotal: ${formatBrl(total)}`)
    lines.push(`Taxa de entrega: ${formatBrl(delivery)}`)
  }
  lines.push(`*Total: ${formatBrl(total + delivery)}*`)
  if (c.notes?.trim()) { lines.push(''); lines.push(`Observações: ${c.notes.trim()}`) }
  return lines.join('\n')
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
}
