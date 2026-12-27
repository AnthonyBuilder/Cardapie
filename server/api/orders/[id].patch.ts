import { ORDER_STATUSES, orderReceipt, type OrderStatus, type PaymentStatus } from '../../../utils/orders'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id') ?? ''
  if (!/^[a-f0-9]{32}$/.test(id)) throw createError({ statusCode: 404, statusMessage: 'Pedido não encontrado.' })
  const body = await readBody(event)
  const validStatus = typeof body?.status === 'string' && Object.hasOwn(ORDER_STATUSES, body.status)
  const validPayment = body?.paymentStatus === 'pendente' || body?.paymentStatus === 'pago'
  if (validStatus === validPayment || (body?.status !== undefined && !validStatus) || (body?.paymentStatus !== undefined && !validPayment)) {
    throw createError({ statusCode: 400, statusMessage: 'Situação do pedido inválida.' })
  }
  const changes = validStatus ? { status: body.status as OrderStatus } : { paymentStatus: body.paymentStatus as PaymentStatus }
  const updated = await updateRestaurantOrder(user.restaurantId, id, changes)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return orderReceipt(updated)
})
