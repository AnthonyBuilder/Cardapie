import { cartItemPrice, type CartItem, type Product } from './menu'
import type { OrderReceipt } from './orders'

export interface OrderHistoryItem {
  productId: string
  name: string
  qty: number
  unitPrice: number
  extras: { id: string; name: string }[]
}

export interface OrderHistoryEntry {
  id: string
  createdAt: number
  total: number
  items: OrderHistoryItem[]
}

export const ORDER_HISTORY_LIMIT = 20
const idPattern = /^[a-zA-Z0-9_-]{4,40}$/
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

function isHistoryEntry(value: unknown): value is OrderHistoryEntry {
  if (!isRecord(value) || typeof value.id !== 'string' || !/^[a-f0-9]{32}$/.test(value.id) ||
      !isAmount(value.createdAt) || value.createdAt > 8640000000000000 || !isAmount(value.total) || !Array.isArray(value.items) ||
      value.items.length < 1 || value.items.length > 100) return false
  const products = new Set<string>()
  for (const item of value.items) {
    if (!isRecord(item) || typeof item.productId !== 'string' || !idPattern.test(item.productId) ||
        products.has(item.productId) || !isText(item.name, 80) || !isAmount(item.unitPrice) ||
        typeof item.qty !== 'number' || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99 ||
        !Array.isArray(item.extras) || item.extras.length > 20) return false
    products.add(item.productId)
    const extras = new Set<string>()
    for (const extra of item.extras) {
      if (!isRecord(extra) || typeof extra.id !== 'string' || !idPattern.test(extra.id) ||
          extras.has(extra.id) || !isText(extra.name, 60)) return false
      extras.add(extra.id)
    }
  }
  return true
}

export function parseOrderHistory(raw: string | null): OrderHistoryEntry[] {
  if (raw === null) return []
  const parsed: unknown = JSON.parse(raw)
  if (!Array.isArray(parsed) || parsed.length > ORDER_HISTORY_LIMIT || !parsed.every(isHistoryEntry)) {
    throw new Error('Histórico inválido.')
  }
  if (new Set(parsed.map((entry) => entry.id)).size !== parsed.length) throw new Error('Histórico inválido.')
  return parsed.map((entry) => ({
    id: entry.id,
    createdAt: entry.createdAt,
    total: entry.total,
    items: entry.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      qty: item.qty,
      unitPrice: item.unitPrice,
      extras: item.extras.map(({ id, name }) => ({ id, name })),
    })),
  }))
}

export function historyEntryFromReceipt(receipt: OrderReceipt): OrderHistoryEntry {
  const entry: OrderHistoryEntry = {
    id: receipt.id,
    createdAt: receipt.createdAt,
    total: receipt.total,
    items: receipt.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      qty: item.qty,
      unitPrice: item.price,
      extras: (item.extras || []).map(({ id, name }) => ({ id, name })),
    })),
  }
  if (!isHistoryEntry(entry)) throw new Error('Pedido inválido para o histórico.')
  return entry
}

export function prepareRepeatOrder(entry: OrderHistoryEntry, products: Product[]) {
  const byId = new Map(products.map((product) => [product.id, product]))
  const items: CartItem[] = []
  const unavailableProducts: string[] = []
  const unavailableExtras: string[] = []
  const changedPrices: string[] = []
  const changedNames: string[] = []
  for (const previous of entry.items) {
    const product = byId.get(previous.productId)
    if (!product || !product.available) {
      unavailableProducts.push(previous.name)
      continue
    }
    if (previous.name !== product.name) changedNames.push(`${previous.name} → ${product.name}`)
    const extras = new Map((product.extras || []).map((extra) => [extra.id, extra]))
    const extraIds = previous.extras.filter((extra) => {
      const current = extras.get(extra.id)
      if (current) {
        if (extra.name !== current.name) changedNames.push(`${extra.name} → ${current.name}`)
        return true
      }
      unavailableExtras.push(`${previous.name}: ${extra.name}`)
      return false
    }).map((extra) => extra.id)
    const item: CartItem = { productId: product.id, qty: previous.qty, note: '', extraIds }
    if (cartItemPrice(product, item) !== previous.unitPrice) changedPrices.push(product.name)
    items.push(item)
  }
  return { items, unavailableProducts, unavailableExtras, changedPrices, changedNames }
}
