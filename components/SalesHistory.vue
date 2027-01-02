<script setup lang="ts">
import { formatBrl, type Customer } from '../utils/menu'
import type { OrderReceipt } from '../utils/orders'

const modeIcons = {
  entrega: 'pin',
  retirada: 'store',
  mesa: 'utensils',
} as const satisfies Record<Customer['mode'], 'pin' | 'store' | 'utensils'>

const expanded = ref(true)
const orders = ref<OrderReceipt[]>([])
const cursor = ref<string | null>(null)
const loading = ref(false)
const loaded = ref(false)
const error = ref('')
const retryMore = ref(false)

async function load(more = false) {
  if (loading.value) return
  loading.value = true
  error.value = ''
  retryMore.value = more
  try {
    const data = await $fetch<{ orders: OrderReceipt[]; nextCursor: string | null }>('/api/orders', {
      query: more && cursor.value ? { cursor: cursor.value } : {},
    })
    orders.value = more ? [...orders.value, ...data.orders] : data.orders
    cursor.value = data.nextCursor
    loaded.value = true
  } catch (e: unknown) {
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage : 'Não foi possível carregar o histórico.'
  } finally {
    loading.value = false
  }
}

function toggle() {
  expanded.value = !expanded.value
  if (expanded.value && !loaded.value && !loading.value) void load()
}
onMounted(() => { void load() })
</script>

<template>
  <section class="card sales-history management-card" :class="{ 'is-expanded': expanded }">
    <button type="button" class="history-toggle" :aria-expanded="expanded" aria-controls="sales-history-details" @click="toggle">
      <span class="history-heading-wrap">
        <span class="history-icon"><AppIcon name="orders" /></span>
        <span class="history-heading">
          <strong>Histórico de vendas</strong>
          <small>Pedidos e observações em resumo</small>
        </span>
      </span>
      <span class="history-toggle-label">{{ expanded ? 'Recolher' : 'Expandir' }} <AppIcon name="chevron" :class="{ expanded }" /></span>
    </button>
    <div id="sales-history-details" :inert="!expanded" :aria-hidden="!expanded">
      <Transition name="disclosure">
        <div v-show="expanded" class="disclosure-panel">
          <div class="disclosure-inner">
            <div class="history-content">
              <div class="history-intro">
                <p>Todos os pedidos, inclusive pendentes e cancelados, do mais recente ao mais antigo.</p>
                <button v-if="loaded" type="button" class="btn small" :disabled="loading" @click="load()">Atualizar</button>
              </div>
              <p v-if="loading && !loaded" class="muted" role="status">Carregando histórico…</p>
              <div v-if="error" class="history-error">
                <p class="error" role="alert">{{ error }}<template v-if="loaded"> Os dados exibidos são da última consulta bem-sucedida.</template></p>
                <button type="button" class="btn small" :disabled="loading" @click="load(retryMore)">Tentar novamente</button>
              </div>
              <p v-if="loaded && !orders.length" class="history-empty">Nenhum pedido encontrado.</p>
              <ol v-if="orders.length" class="history-list">
                <li v-for="order in orders" :key="order.id" class="history-order">
                  <div class="history-order-heading">
                    <div class="history-order-title">
                      <strong>Pedido #{{ order.id.slice(0, 8).toUpperCase() }}</strong>
                      <time :datetime="new Date(order.createdAt).toISOString()">{{ new Date(order.createdAt).toLocaleString('pt-BR') }}</time>
                    </div>
                    <strong class="history-total">{{ formatBrl(order.total) }}</strong>
                  </div>
                  <div class="history-status">
                    <OrderStatusBadge :status="order.status" :mode="order.customer.mode" />
                    <PaymentStatusBadge :status="order.paymentStatus" :method="order.paymentMethod" />
                    <span class="history-mode" :class="`mode-${order.customer.mode}`">
                      <AppIcon :name="modeIcons[order.customer.mode]" />
                      {{ order.customer.mode === 'entrega' ? 'Entrega' : order.customer.mode === 'mesa' ? 'Mesa' : 'Retirada' }}
                    </span>
                  </div>
                  <p v-if="order.discount" class="history-customer"><strong>Desconto do cupom:</strong> -{{ formatBrl(order.discount) }}</p>
                  <p class="history-customer"><strong>Cliente:</strong> {{ order.customer.name }}</p>
                  <ul class="history-items">
                    <li v-for="item in order.items" :key="item.productId">
                      <span>{{ item.qty }}× {{ item.name }}</span>
                      <small v-if="item.note?.trim()">Observação: {{ item.note }}</small>
                    </li>
                  </ul>
                  <p v-if="order.customer.notes?.trim()" class="history-note"><strong>Observação do cliente:</strong> {{ order.customer.notes }}</p>
                  <p v-if="!order.customer.notes?.trim() && !order.items.some((item) => item.note?.trim())" class="history-no-note">Sem observações.</p>
                </li>
              </ol>
              <button v-if="cursor" type="button" class="btn small history-more" :disabled="loading" @click="load(true)">{{ loading ? 'Carregando…' : 'Carregar mais pedidos' }}</button>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </section>
</template>

<style scoped>
.sales-history { padding: 0; overflow: hidden; }
.history-toggle { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 22px 24px; border: 0; background: transparent; color: var(--fg); text-align: left; cursor: pointer; }
.history-heading-wrap { display: flex; align-items: center; gap: 14px; min-width: 0; }
.history-icon { display: grid; place-items: center; flex: none; width: 46px; height: 46px; border-radius: 14px; background: #fae9e7; color: #b94a51; }
.history-icon .app-icon { width: 22px; height: 22px; }
.history-heading { display: grid; gap: 4px; min-width: 0; }
.history-heading > strong { font-size: 1.12rem; }
.history-heading small { color: var(--muted); font-size: .8rem; }
.history-toggle-label { display: inline-flex; align-items: center; gap: 6px; flex: none; color: var(--brand); font-size: .78rem; font-weight: 700; }
.history-toggle-label .app-icon { width: 16px; height: 16px; transition: transform .18s; }
.history-toggle-label .expanded { transform: rotate(180deg); }
.history-content { display: grid; gap: 14px; padding: 0 24px 24px; }
.history-intro { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
.history-intro p, .history-empty { margin: 0; color: var(--muted); font-size: .8rem; line-height: 1.5; }
.history-error { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.history-error p { margin: 0; }
.history-list { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.history-order { display: grid; gap: 9px; min-width: 0; padding: 16px; border: 1px solid #f0e2e0; border-radius: 12px; background: #fff; }
.history-order-heading { display: flex; justify-content: space-between; gap: 12px; }
.history-order-title { display: grid; gap: 3px; min-width: 0; font-size: .85rem; }
.history-order-title time, .history-items small, .history-no-note { color: #806f71; font-size: .75rem; }
.history-total { flex: none; font-size: .9rem; }
.history-status { display: flex; flex-wrap: wrap; gap: 6px; }
.history-status span { padding: 4px 8px; border-radius: 6px; background: #f9efed; color: #79565a; font-size: .7rem; font-weight: 700; }
.history-status .history-mode { display: inline-flex; align-items: center; gap: 5px; }
.history-mode .app-icon { width: 13px; height: 13px; }
.history-status .history-mode.mode-entrega { background: #e8f1fb; color: #356da0; }
.history-status .history-mode.mode-retirada { background: #edf7ee; color: #26734f; }
.history-status .history-mode.mode-mesa { background: #fbf0df; color: #805313; }
.history-customer, .history-note, .history-no-note { margin: 0; overflow-wrap: anywhere; }
.history-customer, .history-note, .history-items { font-size: .8rem; }
.history-items { display: grid; gap: 6px; margin: 0; padding-left: 18px; overflow-wrap: anywhere; }
.history-items small { display: block; margin-top: 2px; }
.history-more { justify-self: start; }
@media (max-width: 480px) {
  .history-toggle { padding: 16px; }
  .history-heading-wrap { gap: 10px; }
  .history-icon { width: 38px; height: 38px; border-radius: 11px; }
  .history-heading > strong { font-size: .97rem; }
  .history-heading small, .history-toggle-label { font-size: .72rem; }
  .history-content { padding: 0 16px 16px; }
  .history-order { padding: 14px; }
}
</style>
