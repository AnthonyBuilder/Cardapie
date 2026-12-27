<script setup lang="ts">
import { ORDER_STATUSES, type OrderStatus } from '../../../utils/orders'

definePageMeta({ key: (route) => route.path })

const route = useRoute()
const slug = String(route.params.slug)
const id = String(route.params.id)
const status = ref<OrderStatus | null>(null)
const loading = ref(false)
const error = ref('')
let timer: ReturnType<typeof setInterval> | undefined

useHead({
  title: 'Acompanhar pedido — Cardapie',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})

async function updateStatus() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const result = await $fetch<{ status: OrderStatus }>(`/api/public/${encodeURIComponent(slug)}/orders/${encodeURIComponent(id)}/status`)
    status.value = result.status
  } catch (e: unknown) {
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage : 'Não foi possível consultar o pedido. Tente novamente.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void updateStatus()
  timer = setInterval(() => { void updateStatus() }, 30000)
})
onBeforeUnmount(() => { if (timer) clearInterval(timer) })
</script>

<template>
  <main class="checkout-page">
    <header class="checkout-header">
      <NuxtLink :to="`/${encodeURIComponent(slug)}`" class="checkout-back">← Voltar ao cardápio</NuxtLink>
    </header>
    <section class="checkout-result">
      <span class="section-kicker">ACOMPANHE SEU PEDIDO</span>
      <h1>Pedido #{{ id.slice(0, 8).toUpperCase() }}</h1>
      <p v-if="status && !error" role="status">Situação: <strong>{{ ORDER_STATUSES[status] }}</strong></p>
      <p v-else-if="loading">Consultando pedido…</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p class="muted">A situação é atualizada pelo restaurante. Esta página consulta atualizações a cada 30 segundos enquanto estiver aberta.</p>
      <button type="button" class="btn primary" :disabled="loading" @click="updateStatus">{{ loading ? 'Atualizando…' : 'Atualizar situação' }}</button>
      <p class="muted">Salve o endereço desta página para consultar novamente. Quem tiver o link também poderá ver a situação.</p>
    </section>
  </main>
</template>
