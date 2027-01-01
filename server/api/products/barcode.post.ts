import { isOpenFoodFactsImage } from '../../../utils/openFoodFacts'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const restaurant = await getRestaurantById(user.restaurantId)
  if (!restaurant) throw createError({ statusCode: 404, statusMessage: 'Restaurante não encontrado.' })
  if (restaurant.plan !== 'pro') throw createError({ statusCode: 403, statusMessage: 'Consulta por código de barras disponível no plano Pro.' })
  const body: unknown = await readBody(event)
  const code = body && typeof body === 'object' && 'code' in body ? body.code : undefined
  if (typeof code !== 'string' || !/^(?:\d{8}|\d{12,14})$/.test(code)) {
    throw createError({ statusCode: 400, statusMessage: 'Informe um código de barras com 8, 12, 13 ou 14 dígitos.' })
  }
  if (await hitRateLimit(`barcode:${user.id}`, 15, 60) || await hitRateLimit('barcode:openfoodfacts', 12, 60)) {
    throw createError({ statusCode: 429, statusMessage: 'Muitas consultas de produtos. Tente novamente em um minuto.' })
  }

  let response: Response
  try {
    response = await fetch(`https://world.openfoodfacts.org/api/v3.6/product/${code}.json?fields=product_name_pt,product_name,brands,quantity,image_front_url,image_url`, {
      headers: { 'User-Agent': 'Cardapie/1.0 (zetasolucoes@gmail.com)' },
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Não foi possível consultar o Open Food Facts. Tente novamente.' })
  }
  if (response.status === 404) throw createError({ statusCode: 404, statusMessage: 'Produto não encontrado. Cadastre os dados manualmente.' })
  if (response.status === 429 || response.status === 503) {
    throw createError({ statusCode: 503, statusMessage: 'O catálogo está temporariamente indisponível. Tente novamente mais tarde.' })
  }
  if (!response.ok) throw createError({ statusCode: 502, statusMessage: 'Não foi possível consultar o Open Food Facts. Tente novamente.' })

  let data: unknown
  try {
    data = await response.json()
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'O catálogo retornou uma resposta inválida. Tente novamente.' })
  }
  if (!data || typeof data !== 'object' || !('status' in data) || data.status !== 'success' || !('product' in data) || !data.product || typeof data.product !== 'object') {
    throw createError({ statusCode: 502, statusMessage: 'O catálogo retornou uma resposta inválida. Tente novamente.' })
  }
  const product = data.product as Record<string, unknown>
  const text = (value: unknown, limit: number) => typeof value === 'string' ? value.trim().slice(0, limit) : ''
  const name = text(product.product_name_pt, 80) || text(product.product_name, 80)
  if (!name) throw createError({ statusCode: 404, statusMessage: 'O produto não possui nome no catálogo. Cadastre os dados manualmente.' })
  const brands = text(product.brands, 120)
  const quantity = text(product.quantity, 100)
  const description = [brands && `Marca: ${brands}`, quantity && `Quantidade: ${quantity}`].filter(Boolean).join(' · ')
  const image = [product.image_front_url, product.image_url].find(isOpenFoodFactsImage) || ''
  if (!image && (product.image_front_url || product.image_url)) {
    console.warn('O catálogo retornou uma URL de imagem inválida para o produto consultado.')
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { name, description, image }
})

