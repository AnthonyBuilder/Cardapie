import { ValidationError } from '../../../utils/menu'
import { reportRange } from '../../../utils/management'
import { summarizeFinanceChart, summarizeOrderPayments, summarizeOrders, summarizeOrderStatuses, summarizePayments } from '../../../utils/reports'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
  if (restaurant.plan !== 'pro') throw createError({ statusCode: 403, statusMessage: 'Relatório disponível no plano Pro.' })
  const query = getQuery(event)
  let since: number
  let until: number
  try {
    ;({ since, until } = reportRange(query.from, query.to))
  } catch (error) {
    if (error instanceof ValidationError) throw createError({ statusCode: 400, statusMessage: error.message })
    throw error
  }
  const orders = await listOrdersForReport(user.restaurantId, since, until)
  const [paymentOrders, expenses] = await Promise.all([
    listPaymentsForReport(user.restaurantId, since, until, orders),
    listExpenses(user.restaurantId, since, until),
  ])
  const expenseTotal = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return {
    since,
    until,
    ...summarizeOrders(orders),
    orderList: orders.map((order) => ({
      id: order.id,
      createdAt: order.createdAt,
      customerName: order.customer?.name || 'Cliente não informado',
      mode: order.customer?.mode,
      status: order.status,
      total: order.total,
      items: order.items.map(({ name, qty }) => ({ name, qty })),
    })),
    orderStatuses: summarizeOrderStatuses(orders),
    orderPayments: summarizeOrderPayments(orders),
    ...summarizePayments(paymentOrders, since, until),
    expenseTotal,
    expenses,
    financeChart: {
      weekly: summarizeFinanceChart(paymentOrders, expenses, since, until, 'weekly'),
      monthly: summarizeFinanceChart(paymentOrders, expenses, since, until, 'monthly'),
    },
  }
})
