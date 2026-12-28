import { historyEntryFromReceipt, ORDER_HISTORY_LIMIT, parseOrderHistory, type OrderHistoryEntry } from '../utils/orderHistory'
import type { OrderReceipt } from '../utils/orders'

export function useOrderHistory(slug: string) {
  const entries = ref<OrderHistoryEntry[]>([])
  const historyError = ref('')
  const storageKey = `cardapio-history:${slug}`

  function loadHistory(): boolean {
    try {
      entries.value = parseOrderHistory(localStorage.getItem(storageKey))
      historyError.value = ''
      return true
    } catch {
      entries.value = []
      historyError.value = 'Não foi possível acessar o histórico neste navegador. Os dados podem estar indisponíveis ou corrompidos.'
      return false
    }
  }

  function rememberOrder(receipt: OrderReceipt): boolean {
    if (!loadHistory()) return false
    try {
      const entry = historyEntryFromReceipt(receipt)
      const updated = [entry, ...entries.value.filter((previous) => previous.id !== entry.id)].slice(0, ORDER_HISTORY_LIMIT)
      localStorage.setItem(storageKey, JSON.stringify(updated))
      entries.value = updated
      return true
    } catch {
      historyError.value = 'Não foi possível salvar este pedido no histórico deste navegador.'
      return false
    }
  }

  function removeOrder(id: string): boolean {
    if (!loadHistory()) return false
    try {
      const updated = entries.value.filter((entry) => entry.id !== id)
      localStorage.setItem(storageKey, JSON.stringify(updated))
      entries.value = updated
      return true
    } catch {
      historyError.value = 'Não foi possível remover o pedido do histórico.'
      return false
    }
  }

  function clearHistory(): boolean {
    try {
      localStorage.removeItem(storageKey)
      entries.value = []
      historyError.value = ''
      return true
    } catch {
      historyError.value = 'Não foi possível limpar o histórico neste navegador.'
      return false
    }
  }

  onMounted(() => { loadHistory() })
  return { entries, historyError, loadHistory, rememberOrder, removeOrder, clearHistory }
}
