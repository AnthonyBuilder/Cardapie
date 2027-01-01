export function isOpenFoodFactsImage(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 280 || !/^https:\/\//.test(value) || /\s/.test(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'images.openfoodfacts.org' &&
      !url.username && !url.password && !url.port && url.pathname.startsWith('/images/products/')
  } catch {
    return false
  }
}
