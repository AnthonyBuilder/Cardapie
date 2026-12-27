import { slugify, toPublicView } from '../../../utils/menu'

export default defineEventHandler(async (event) => {
  const slug = slugify(getRouterParam(event, 'slug') ?? '')
  const restaurant = slug ? await getRestaurantBySlug(slug) : null
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.' })
  // CDN guarda por 30 s: alívio de carga sem demorar para refletir edições
  setResponseHeader(event, 'Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120')
  return { ...toPublicView(restaurant), pixAutomatic: !!useRuntimeConfig().mercadoPagoAccessToken }
})
