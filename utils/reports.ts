import { ORDER_STATUSES, type Order } from './orders'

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

export function summarizePayments(orders: Pick<Order, 'status' | 'total' | 'paymentStatus' | 'paymentMethod' | 'paidAt' | 'createdAt'>[], since: number, until: number) {
  const payments = orders.filter((order) => {
    const date = order.paidAt ?? order.createdAt
    return order.status !== 'cancelado' && order.paymentStatus === 'pago' && date >= since && date <= until
  })
  return {
    revenue: payments.reduce((sum, order) => sum + order.total, 0),
    legacyPayments: payments.filter((order) => order.paidAt === undefined).length,
  }
}

export function summarizeOrderPayments(orders: Pick<Order, 'status' | 'total' | 'paymentStatus' | 'paymentMethod'>[]) {
  return (['pix', 'combinar'] as const).flatMap((method) =>
    (['pendente', 'pago'] as const).map((status) => {
      const selected = orders.filter((order) => order.status !== 'cancelado' && order.paymentMethod === method && order.paymentStatus === status)
      return { method, status, count: selected.length, total: selected.reduce((sum, order) => sum + order.total, 0) }
    }),
  )
}
