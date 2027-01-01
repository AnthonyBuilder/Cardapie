<script setup lang="ts">
import type { Restaurant } from '../../utils/menu'

useHead({ title: 'Relatórios e despesas — Cardápie', meta: [{ name: 'robots', content: 'noindex' }] })

const restaurant = ref<Restaurant | null>(null)
const loading = ref(true)
const error = ref('')

async function loadRestaurant() {
  loading.value = true
  error.value = ''
  try {
    restaurant.value = await $fetch<Restaurant>('/api/restaurant')
  } catch (e: unknown) {
    const response = typeof e === 'object' && e && 'statusCode' in e ? e.statusCode : null
    if (response === 401) {
      await navigateTo('/entrar')
      return
    }
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage : 'Não foi possível carregar o restaurante.'
  } finally {
    loading.value = false
  }
}

onMounted(() => { void loadRestaurant() })
</script>

<template>
  <div class="panel-page">
    <header class="panel-top">
      <NuxtLink to="/painel" class="brand"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardápie<span class="brand-dot">.</span></span></NuxtLink>
      <span class="panel-top-label">ÁREA DO RESTAURANTE</span>
      <div class="grow" />
      <NuxtLink to="/painel?secao=pedidos" class="btn ghost"><AppIcon name="arrow-left" /> Voltar aos pedidos</NuxtLink>
    </header>
    <main class="panel-body">
      <div class="panel-section-heading">
        <div><span class="section-kicker">GESTÃO DO RESTAURANTE · PRO</span><h1>Relatórios e despesas</h1><p>Acompanhe seus pedidos e suas finanças em um só lugar.</p></div>
      </div>
      <p v-if="loading" class="muted" role="status">Carregando…</p>
      <div v-else-if="error" class="card">
        <p class="error" role="alert">{{ error }}</p>
        <button type="button" class="btn small" @click="loadRestaurant">Tentar novamente</button>
      </div>
      <div v-else-if="restaurant?.plan !== 'pro'" class="card">
        <h2>Disponível no plano Pro</h2>
        <p>Assine o Pro para consultar relatórios e registrar despesas.</p>
        <NuxtLink to="/painel/checkout" class="btn primary">Conhecer o Pro</NuxtLink>
      </div>
      <template v-else>
        <OrdersReport />
        <SalesHistory />
      </template>
    </main>
  </div>
</template>

<style scoped>
.panel-section-heading h1 { margin: 8px 0 4px; font-size: 1.5rem; }
</style>
