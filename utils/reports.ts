import type { Order } from './orders'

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
    products: [...products.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name)).slice(0, 5),
  }
}
