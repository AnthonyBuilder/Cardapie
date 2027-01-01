import { newId, ValidationError } from '../../../utils/menu'
import { parseExpense } from '../../../utils/management'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
  if (restaurant.plan !== 'pro') throw createError({ statusCode: 403, statusMessage: 'Despesas disponíveis no plano Pro.' })
  let expense
  try {
    expense = parseExpense(await readBody(event), newId())
  } catch (error) {
    if (error instanceof ValidationError) throw createError({ statusCode: 400, statusMessage: error.message })
    throw error
  }
  await getAdminFirestore().collection('restaurants').doc(user.restaurantId).collection('expenses').doc(expense.id).create(expense)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return expense
})
