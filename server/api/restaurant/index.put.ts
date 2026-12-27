import { sanitizeRestaurantInput, ValidationError } from '../../../utils/menu'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const current = await getRestaurantById(user.restaurantId)
  if (!current) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })

  const input = await readBody(event)
  if (!input || typeof input !== 'object') throw createError({ statusCode: 400, statusMessage: 'Dados inválidos.' })
  if (input.updatedAt !== current.updatedAt) {
    throw createError({ statusCode: 409, statusMessage: 'O cardápio foi alterado em outra sessão. Recarregue o painel antes de salvar.' })
  }
  let next
  try {
    next = sanitizeRestaurantInput(input, current)
    next.updatedAt = Math.max(Date.now(), current.updatedAt + 1)
  } catch (e) {
    if (e instanceof ValidationError) throw createError({ statusCode: 400, statusMessage: e.message })
    throw e
  }
  await updateRestaurant(current, next)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return next
})
