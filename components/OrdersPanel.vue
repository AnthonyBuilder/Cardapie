<script setup lang="ts">
import type { Customer } from '../utils/menu'
import { ORDER_STATUSES, orderStatusLabel, orderStatusWhatsAppUrl, type OrderReceipt, type OrderStatus, type PaymentStatus } from '../utils/orders'
import { PAYMENT_OPTIONS, paymentMethodLabel } from '../utils/payments'

const modeIcons = {
  entrega: 'pin',
  retirada: 'store',
  mesa: 'utensils',
} as const satisfies Record<Customer['mode'], string>

const props = defineProps<{ refresh: number; pro: boolean }>()
const orders = ref<OrderReceipt[]>([])
const cursor = ref<string | null>(null)
const loading = ref(false)
const updating = ref('')
const error = ref('')
const errorOrderId = ref('')
const loaded = ref(false)
const view = ref<'ativos' | 'historico'>('ativos')

const activeOrders = computed(() => orders.value.filter((order) => order.status !== 'concluido' && order.status !== 'cancelado'))
const historyOrders = computed(() => orders.value.filter((order) => order.status === 'concluido' || order.status === 'cancelado'))

async function load(more = false) {
  if (loading.value || updating.value) return
  loading.value = true
  error.value = ''
  errorOrderId.value = ''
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
      ? data.statusMessage : 'Não foi possível carregar os pedidos.'
  } finally {
    loading.value = false
  }
}

async function changeOrder(order: OrderReceipt, field: 'status' | 'paymentStatus', event: Event) {
  const select = event.target as HTMLSelectElement
  const value = select.value
  if (field === 'paymentStatus' && value === 'pago' && !confirm('Confirme que você verificou o recebimento do pagamento antes de marcar como pago.')) {
    select.value = order.paymentStatus
    return
  }
  const updated = await updateOrder(order, field === 'status'
    ? { status: value as OrderStatus }
    : { paymentStatus: value as PaymentStatus })
  if (!updated) select.value = field === 'status' ? order.status : order.paymentStatus
}

async function finalizeOrder(order: OrderReceipt) {
  if (!confirm('Finalizar este pedido? Ele será movido para o histórico.')) return
  await updateOrder(order, { status: 'concluido' })
}

async function updateOrder(order: OrderReceipt, body: { status: OrderStatus } | { paymentStatus: PaymentStatus }) {
  updating.value = order.id
  error.value = ''
  errorOrderId.value = ''
  try {
    const updated = await $fetch<OrderReceipt>(`/api/orders/${order.id}`, { method: 'PATCH', body })
    const index = orders.value.findIndex((item) => item.id === order.id)
    if (index >= 0) orders.value[index] = updated
    return true
  } catch (e: unknown) {
    errorOrderId.value = order.id
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage : 'Não foi possível atualizar o pedido.'
  } finally {
    updating.value = ''
  }
  return false
}

onMounted(() => { void load() })
watch(() => props.refresh, () => { void load() })
</script>

<template>
  <main class="panel-body orders-panel">
    <div class="panel-section-heading">
      <div><span class="section-kicker">ACOMPANHE SUAS VENDAS</span><h2>Pedidos</h2><p>Consulte os pedidos e atualize cada etapa. A lista é atualizada manualmente.</p></div>
      <div class="orders-heading-actions">
        <a v-if="pro" class="btn small" href="/painel/relatorios"><AppIcon name="chart" /> Relatórios e despesas</a>
        <button class="btn small" :disabled="loading || !!updating" @click="load()">{{ loading ? 'Atualizando…' : 'Atualizar pedidos' }}</button>
      </div>
    </div>
    <nav class="orders-tabs" aria-label="Lista de pedidos">
      <button :class="{ on: view === 'ativos' }" :aria-current="view === 'ativos' ? 'page' : undefined" @click="view = 'ativos'">Pedidos ativos <span>{{ activeOrders.length }}</span></button>
      <button :class="{ on: view === 'historico' }" :aria-current="view === 'historico' ? 'page' : undefined" @click="view = 'historico'">Histórico <span>{{ historyOrders.length }}</span></button>
    </nav>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="!loaded && loading" class="muted">Carregando pedidos…</p>
    <div v-else-if="loaded && view === 'ativos' && activeOrders.length === 0" class="card orders-empty"><span class="orders-empty-icon"><AppIcon name="orders" /></span><strong>Nenhum pedido ativo.</strong><p>Novos pedidos enviados pelos clientes aparecerão aqui.</p></div>
    <div v-else-if="loaded && view === 'historico' && historyOrders.length === 0" class="card orders-empty"><span class="orders-empty-icon"><AppIcon name="orders" /></span><strong>Histórico vazio.</strong><p>Pedidos concluídos ou cancelados aparecerão aqui.</p></div>
    <article v-for="order in view === 'ativos' ? activeOrders : historyOrders" :key="order.id" class="card order-card">
      <header class="order-card-header">
        <div class="order-heading">
          <span class="section-kicker">PEDIDO #{{ order.id.slice(0, 8).toUpperCase() }}</span>
          <h3>{{ order.customer.name }}</h3>
          <time :datetime="new Date(order.createdAt).toISOString()"><AppIcon name="clock" /> {{ new Date(order.createdAt).toLocaleString('pt-BR') }}</time>
        </div>
        <div class="order-total"><span>Total do pedido</span><strong>{{ formatBrl(order.total) }}</strong></div>
      </header>
      <div class="order-meta">
        <OrderStatusBadge :status="order.status" :mode="order.customer.mode" />
        <span class="order-mode" :class="`mode-${order.customer.mode}`"><AppIcon :name="modeIcons[order.customer.mode]" /> {{ order.customer.mode === 'entrega' ? 'Entrega' : order.customer.mode === 'mesa' ? 'Mesa' : 'Retirada' }}</span>
        <PaymentStatusBadge :status="order.paymentStatus" :method="order.paymentMethod" />
      </div>
      <section class="order-customer-details">
        <div class="order-details-heading"><span class="order-section-icon"><AppIcon name="orders" /></span><h4>Informações do pedido</h4></div>
        <div class="order-details-grid">
          <p v-if="order.customer.mode === 'entrega'"><strong><AppIcon name="pin" /> Endereço de entrega</strong><span>{{ order.customer.address }}</span></p>
          <p v-else-if="order.customer.mode === 'mesa'"><strong><AppIcon name="utensils" /> Número da mesa</strong><span>{{ order.customer.table }}</span></p>
          <p v-else><strong><AppIcon name="store" /> Modalidade</strong><span>Retirada no local</span></p>
          <p v-if="order.customer.phone"><strong><AppIcon name="mobile" /> Telefone</strong><a :href="`tel:+${order.customer.phone}`">{{ order.customer.phone }}</a></p>
          <p><strong><AppIcon :name="PAYMENT_OPTIONS.find(option => option.id === order.paymentMethod)?.icon || 'check'" /> Forma de pagamento</strong><span>{{ paymentMethodLabel(order.paymentMethod) }}{{ order.paymentMethod === 'pix' ? ' (manual)' : '' }}</span></p>
        </div>
      </section>
      <section class="order-products">
        <div class="order-products-heading">
          <div class="order-products-title">
            <span class="order-section-icon"><AppIcon name="cart" /></span>
            <div><h4>Itens do pedido</h4><p>Quantidades e detalhes</p></div>
          </div>
          <span class="order-product-count">{{ order.items.length }} {{ order.items.length === 1 ? 'produto' : 'produtos' }}</span>
        </div>
        <ul class="order-items">
          <li v-for="item in order.items" :key="item.productId">
            <div class="order-item-image">
              <img v-if="item.image" :src="item.image" alt="" loading="lazy" referrerpolicy="no-referrer">
              <AppIcon v-else name="utensils" />
            </div>
            <div class="order-item-info">
              <div class="order-item-heading"><span class="order-quantity" :aria-label="`${item.qty} unidade(s)`">{{ item.qty }}×</span><strong>{{ item.name }}</strong></div>
              <PhotoCredit :image="item.image" />
              <small>{{ formatBrl(item.price) }} por unidade<span v-if="item.extras?.length"> · inclui adicionais</span></small>
              <small v-for="extra in item.extras || []" :key="extra.id">+ {{ extra.name }} ({{ formatBrl(extra.price) }} por unidade)</small>
              <small v-if="item.note" class="order-item-note">Observação: {{ item.note }}</small>
            </div>
            <div class="order-item-price"><span>Total do item</span><strong>{{ formatBrl(item.price * item.qty) }}</strong></div>
          </li>
        </ul>
        <div v-if="order.deliveryFee || order.discount" class="order-breakdown">
          <span>Subtotal dos itens <strong>{{ formatBrl(order.subtotal) }}</strong></span>
          <span v-if="order.deliveryFee">Entrega <strong>{{ formatBrl(order.deliveryFee) }}</strong></span>
          <span v-if="order.discount">Desconto do cupom <strong>-{{ formatBrl(order.discount) }}</strong></span>
        </div>
      </section>
      <p v-if="order.customer.notes" class="order-notes"><strong>Observações do cliente</strong><span>{{ order.customer.notes }}</span></p>
      <section v-if="view === 'ativos'" class="order-operation">
        <div class="order-operation-heading">
          <span class="order-section-icon"><AppIcon name="check" /></span>
          <div><h4>Atualizar pedido</h4><p>As alterações são salvas ao selecionar.</p></div>
        </div>
        <div class="order-actions">
          <label>Situação do pedido
            <select :value="order.status" :class="`status-${order.status}`" :disabled="!!updating || loading" @change="changeOrder(order, 'status', $event)">
              <template v-for="(_, value) in ORDER_STATUSES" :key="value">
                <option v-if="value !== 'saiu_entrega' || order.customer.mode === 'entrega' || order.status === value" :value="value">{{ orderStatusLabel(value, order.customer.mode) }}</option>
              </template>
            </select>
          </label>
          <label v-if="order.paymentMethod !== 'sem_pagamento'">Pagamento
            <select :value="order.paymentStatus" :class="`status-${order.paymentStatus}`" :disabled="!!updating || loading" @change="changeOrder(order, 'paymentStatus', $event)">
              <option value="pendente">Pendente</option>
              <option value="pago">Confirmado manualmente</option>
            </select>
          </label>
        </div>
        <p v-if="updating === order.id" class="muted order-saving" role="status">Salvando alterações…</p>
        <p v-if="error && errorOrderId === order.id" class="error">{{ error }}</p>
        <small v-if="order.paymentMethod === 'pix'" class="muted">Confira o recebimento no banco. O Pix não é confirmado automaticamente.</small>
      </section>
      <div v-else class="order-history-status">
        <strong>{{ order.status === 'concluido' ? 'Pedido concluído' : 'Pedido cancelado' }}</strong>
        <span>{{ order.paymentMethod === 'sem_pagamento' ? 'Sem pagamento' : order.paymentStatus === 'pago' ? 'Pagamento confirmado' : 'Pagamento pendente' }}</span>
      </div>
      <div class="order-command-row">
        <div v-if="!loading && !updating" class="order-contact">
          <a v-if="orderStatusWhatsAppUrl(order)" class="btn whatsapp" :href="orderStatusWhatsAppUrl(order) || undefined" target="_blank" rel="noopener" :aria-label="`Avisar cliente sobre o pedido ${order.id.slice(0, 8).toUpperCase()} pelo WhatsApp`">
            <AppIcon name="message" /> Avisar cliente pelo WhatsApp
          </a>
          <small v-else class="muted">Este pedido não possui telefone válido para contato pelo WhatsApp.</small>
        </div>
        <div v-if="view === 'ativos'" class="order-finalize">
          <button class="btn finalize-order" :disabled="!!updating || loading" @click="finalizeOrder(order)">
            {{ updating === order.id ? 'Salvando…' : 'Finalizar pedido' }}
          </button>
        </div>
      </div>
      <small v-if="view === 'historico' && order.paymentMethod === 'pix'" class="muted">Confira o recebimento no banco. O Pix não é confirmado automaticamente.</small>
    </article>
    <button v-if="cursor" class="btn" :disabled="loading || !!updating" @click="load(true)">{{ loading ? 'Carregando…' : 'Carregar mais pedidos' }}</button>
  </main>
</template>

<style scoped>
.orders-heading-actions { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
