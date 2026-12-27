import type { CartItem } from '../utils/menu'

// Carrinho por restaurante, guardado no navegador (localStorage) para não perder ao recarregar.
export function useCart(slug: string) {
  const items = useState<CartItem[]>(`cart:${slug}`, () => [])
  const loaded = useState<boolean>(`cart-loaded:${slug}`, () => false)
  const storageKey = `cardapio-cart:${slug}`

  onMounted(() => {
    if (loaded.value) return
    try {
      const raw = localStorage.getItem(storageKey)
      const parsed = raw ? JSON.parse(raw) : []
      if (Array.isArray(parsed)) {
        items.value = parsed
          .filter((i) => i && typeof i.productId === 'string' && Number.isInteger(i.qty) && i.qty > 0)
          .map((i) => ({
            productId: i.productId, qty: Math.min(i.qty, 99), note: String(i.note ?? '').slice(0, 120),
            extraIds: Array.isArray(i.extraIds) ? [...new Set<string>(i.extraIds.filter((id: unknown): id is string => typeof id === 'string'))].slice(0, 20) : [],
          }))
      }
    } catch { /* localStorage indisponível: segue só em memória */ }
    loaded.value = true
  })

  watch(items, (value) => {
    if (!loaded.value) return
    try { localStorage.setItem(storageKey, JSON.stringify(value)) } catch { /* ignora */ }
  }, { deep: true })

  const qtyOf = (id: string) => items.value.find((i) => i.productId === id)?.qty ?? 0
  const add = (id: string) => {
    const found = items.value.find((i) => i.productId === id)
    if (found) found.qty = Math.min(found.qty + 1, 99)
    else items.value.push({ productId: id, qty: 1, note: '', extraIds: [] })
  }
  const dec = (id: string) => {
    const found = items.value.find((i) => i.productId === id)
    if (!found) return
    found.qty -= 1
    if (found.qty <= 0) items.value = items.value.filter((i) => i.productId !== id)
  }
  const clear = () => { items.value = [] }
  const removeSubmitted = (submitted: CartItem[]) => {
    const quantities = new Map(submitted.map((item) => [item.productId, item.qty]))
    items.value = items.value.flatMap((item) => {
      const qty = item.qty - (quantities.get(item.productId) || 0)
      return qty > 0 ? [{ ...item, qty }] : []
    })
  }

  return { items, qtyOf, add, dec, clear, removeSubmitted }
}
