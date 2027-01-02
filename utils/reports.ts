import { ORDER_STATUSES, type Order, type OrderStatus } from './orders'
import type { Customer } from './menu'
import { brazilDateKey, type Expense } from './management'
import { PAYMENT_OPTIONS, type PaymentMethod } from './payments'

export type ReportSection = 'overview' | 'orders' | 'finance' | 'expenses' | 'history'

export interface ReportOrder {
  id: string
  createdAt: number
  customerName: string
  mode?: Customer['mode']
  status: OrderStatus
  total: number
  items: { name: string; qty: number }[]
}

export function filterReportOrders(orders: ReportOrder[], status: OrderStatus | '') {
  const filtered = status ? orders.filter((order) => order.status === status) : orders
  return {
    orders: filtered,
    count: filtered.length,
    total: filtered.reduce((sum, order) => sum + (order.status === 'cancelado' ? 0 : order.total), 0),
  }
}

export function summarizeOrderStatuses(orders: Pick<Order, 'status'>[]) {
  return Object.entries(ORDER_STATUSES).map(([status, label]) => ({
    status,
    label,
    count: orders.filter((order) => order.status === status).length,
  }))
}

export function summarizeOrders(orders: Pick<Order, 'status' | 'total' | 'paymentStatus' | 'items'>[]) {
  const included = orders.filter((order) => order.status !== 'cancelado')
  const total = included.reduce((sum, order) => sum + order.total, 0)
  const paid = included.filter((order) => order.paymentStatus === 'pago').reduce((sum, order) => sum + order.total, 0)
  const products = new Map<string, { name: string; quantity: number }>()
  for (const order of included) {
    for (const item of order.items) {
      const current = products.get(item.productId)
      if (current) current.quantity += item.qty
      else products.set(item.productId, { name: item.name, quantity: item.qty })
    }
  }
  return {
    count: included.length, total, paid, average: included.length ? Math.round(total / included.length) : 0,
    products: [...products.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name)),
  }
}

export function summarizePayments(orders: Pick<Order, 'status' | 'total' | 'deliveryFee' | 'paymentStatus' | 'paymentMethod' | 'paidAt' | 'createdAt'>[], since: number, until: number) {
  const payments = orders.filter((order) => {
    const date = order.paidAt ?? order.createdAt
    return order.status !== 'cancelado' && order.paymentStatus === 'pago' && date >= since && date <= until
  })
  return {
    revenue: payments.reduce((sum, order) => sum + order.total, 0),
    deliveryRevenue: payments.reduce((sum, order) => sum + (order.deliveryFee || 0), 0),
    deliveryCount: payments.filter((order) => (order.deliveryFee || 0) > 0).length,
    legacyPayments: payments.filter((order) => order.paidAt === undefined).length,
  }
}

export function summarizeOrderPayments(orders: Pick<Order, 'status' | 'total' | 'paymentStatus' | 'paymentMethod'>[]) {
  const methods: PaymentMethod[] = ['pix', 'combinar', ...PAYMENT_OPTIONS.map((option) => option.id).filter((method) => method !== 'pix' && method !== 'combinar'), 'sem_pagamento']
  return methods.filter((method) => method === 'pix' || method === 'combinar' || orders.some((order) => order.status !== 'cancelado' && order.paymentMethod === method)).flatMap((method) =>
    (method === 'sem_pagamento' ? ['pendente'] as const : ['pendente', 'pago'] as const).map((status) => {
      const selected = orders.filter((order) => order.status !== 'cancelado' && order.paymentMethod === method && (method === 'sem_pagamento' || order.paymentStatus === status))
      return { method, status, count: selected.length, total: selected.reduce((sum, order) => sum + order.total, 0) }
    }),
  )
}

export function summarizeFinanceChart(
  paymentOrders: Pick<Order, 'status' | 'total' | 'paymentStatus' | 'paidAt' | 'createdAt'>[],
  expenses: Expense[],
  since: number,
  until: number,
  granularity: 'weekly' | 'monthly',
) {
  const parseKey = (key: string) => new Date(`${key}T12:00:00.000Z`)
  const bucketKey = (time: number) => {
    const dateKey = brazilDateKey(time)
    if (granularity === 'monthly') return dateKey.slice(0, 7)
    const date = parseKey(dateKey)
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
    return date.toISOString().slice(0, 10)
  }

  const points = new Map<string, { revenue: number; expenses: number }>()
  for (const order of paymentOrders) {
    if (order.status === 'cancelado' || order.paymentStatus !== 'pago') continue
    const date = order.paidAt ?? order.createdAt
    if (date < since || date > until) continue
    const key = bucketKey(date)
    const point = points.get(key) ?? { revenue: 0, expenses: 0 }
    point.revenue += order.total
    points.set(key, point)
  }
  for (const expense of expenses) {
    const key = granularity === 'monthly' ? expense.date.slice(0, 7) : bucketKey(expense.occurredAt)
    const point = points.get(key) ?? { revenue: 0, expenses: 0 }
    point.expenses += expense.amount
    points.set(key, point)
  }

  const startKey = brazilDateKey(since)
  const endKey = brazilDateKey(until)
  const start = parseKey(granularity === 'monthly' ? `${startKey.slice(0, 7)}-01` : startKey)
  if (granularity === 'weekly') start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7))
  const end = parseKey(granularity === 'monthly' ? `${endKey.slice(0, 7)}-01` : endKey)
  const result: { key: string; label: string; revenue: number; expenses: number }[] = []

  for (let cursor = new Date(start); cursor <= end;) {
    const key = granularity === 'monthly' ? cursor.toISOString().slice(0, 7) : cursor.toISOString().slice(0, 10)
    const point = points.get(key) ?? { revenue: 0, expenses: 0 }
    const label = granularity === 'monthly'
      ? new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' }).format(cursor)
      : `${String(cursor.getUTCDate()).padStart(2, '0')}/${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`
    result.push({ key, label, ...point })
    if (granularity === 'monthly') cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1, 12))
    else cursor = new Date(cursor.getTime() + 7 * 86_400_000)
  }
  return result
}
