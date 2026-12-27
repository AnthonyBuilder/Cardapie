export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id') ?? ''
  if (!/^[a-zA-Z0-9]{8,40}$/.test(id)) throw createError({ statusCode: 404 })
  const img = await getImage(id)
  if (!img) throw createError({ statusCode: 404 })
  setResponseHeaders(event, {
    'Content-Type': img.contentType,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  })
  return Buffer.from(img.data, 'base64')
})
