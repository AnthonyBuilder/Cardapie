<script setup lang="ts">
import type { OrderStatus } from '../../../utils/orders'

definePageMeta({ key: (route) => route.path })

const route = useRoute()
const slug = String(route.params.slug)
const id = String(route.params.id)
const order = ref<{ status: OrderStatus; statusLabel: string; items: { name: string; qty: number; image: string }[] } | null>(null)
const loading = ref(false)
const error = ref('')
let timer: ReturnType<typeof setInterval> | undefined

useHead({
  title: 'Acompanhar pedido — Cardápie',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})

async function updateStatus() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    order.value = await $fetch<{ status: OrderStatus; statusLabel: string; items: { name: string; qty: number; image: string }[] }>(`/api/public/${encodeURIComponent(slug)}/orders/${encodeURIComponent(id)}/status`)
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
      <NuxtLink :to="`/${encodeURIComponent(slug)}`" class="checkout-back"><AppIcon name="arrow-left" /> Voltar ao cardápio</NuxtLink>
    </header>
    <section class="checkout-result">
      <span class="section-kicker">ACOMPANHE SEU PEDIDO</span>
      <h1>Acompanhe seu pedido</h1>
      <p class="muted order-number">Pedido #{{ id.slice(0, 8).toUpperCase() }}</p>
      <div v-if="order && !error" class="tracking-status" role="status">
        <span>SITUAÇÃO ATUAL</span>
        <strong>{{ order.statusLabel }}</strong>
      </div>
      <p v-else-if="loading">Consultando pedido…</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p class="muted">A situação é atualizada pelo restaurante. Esta página consulta atualizações a cada 30 segundos enquanto estiver aberta.</p>
      <button type="button" class="btn primary" :disabled="loading" @click="updateStatus">{{ loading ? 'Atualizando…' : 'Atualizar situação' }}</button>
      <section v-if="order && !error && order.items.length" class="tracking-items">
        <h2>Itens do pedido</h2>
        <ul>
          <li v-for="(item, index) in order.items" :key="index">
            <img v-if="item.image" :src="item.image" :alt="`Foto de ${item.name}`" loading="lazy" referrerpolicy="no-referrer">
            <div v-else class="tracking-image-placeholder" aria-hidden="true"><AppIcon name="image" /></div>
            <span><strong>{{ item.name }}</strong><small>Quantidade: {{ item.qty }}</small><PhotoCredit :image="item.image" /></span>
          </li>
        </ul>
      </section>
      <p class="muted">Salve o endereço desta página para consultar novamente. Quem tiver o link também poderá ver a situação e os itens.</p>
    </section>
  </main>
</template>

<style scoped>
.order-number { margin: 0; font-size: .86rem; }
.tracking-status { display: grid; gap: 5px; padding: 20px; border: 1px solid #f0d7d9; border-radius: 14px; background: #fff7f5; }
.tracking-status span { color: #a67159; font-size: .68rem; font-weight: 800; letter-spacing: .12em; }
.tracking-status strong { color: var(--brand); font-size: clamp(1.5rem, 5vw, 2rem); line-height: 1.15; }
.tracking-items { padding-top: 6px; border-top: 1px solid var(--line); }
.tracking-items h2 { margin: 10px 0; font-size: .9rem; }
.tracking-items ul { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.tracking-items li { display: flex; align-items: center; gap: 12px; font-size: .85rem; }
.tracking-items img, .tracking-image-placeholder { width: 52px; height: 52px; flex: none; border-radius: 10px; object-fit: cover; background: #f7f1f0; }
.tracking-image-placeholder { display: grid; place-items: center; color: var(--muted); }
.tracking-items small { display: block; color: var(--muted); font-size: .78rem; }
</style>
