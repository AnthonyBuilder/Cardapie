<script setup lang="ts">
import type { Restaurant } from '../../utils/menu'
import type { ReportSection } from '../../utils/reports'

useHead({ title: 'Relatórios e despesas — Cardavo', meta: [{ name: 'robots', content: 'noindex' }] })

const restaurant = ref<Restaurant | null>(null)
const loading = ref(true)
const error = ref('')
const activeSection = ref<ReportSection>('overview')
const historyVisited = ref(false)
const sections = [
  { id: 'overview', label: 'Visão geral', icon: 'chart' },
  { id: 'orders', label: 'Pedidos', icon: 'orders' },
  { id: 'finance', label: 'Financeiro', icon: 'card' },
  { id: 'expenses', label: 'Despesas', icon: 'cash' },
  { id: 'history', label: 'Histórico de vendas', icon: 'clock' },
] as const

function selectSection(section: ReportSection) {
  activeSection.value = section
  if (section === 'history') historyVisited.value = true
}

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
  <div class="panel-page reports-page">
    <header class="panel-top">
      <NuxtLink to="/painel" class="brand"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardavo<span class="brand-dot">.</span></span></NuxtLink>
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
        <NuxtLink to="/painel/pro" class="btn primary">Conhecer o Pro</NuxtLink>
      </div>
      <div v-else class="reports-layout">
        <SectionNavigation :model-value="activeSection" :items="sections" label="Seções dos relatórios" eyebrow="SEUS RELATÓRIOS" title="Explore seus dados" hint="Escolha uma seção para acompanhar seu negócio." @update:model-value="selectSection" />
        <div class="reports-main">
          <Transition name="section-content">
          <OrdersReport v-show="activeSection !== 'history'" :section="activeSection" />
          </Transition>
          <Transition name="section-content">
          <SalesHistory v-if="historyVisited" v-show="activeSection === 'history'" />
          </Transition>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.panel-section-heading h1 { margin: 8px 0 4px; font-size: 1.5rem; }
.reports-page { width: min(100% - 48px, 1280px); }
.reports-layout { display: grid; grid-template-columns: 218px minmax(0, 1fr); align-items: start; gap: 20px; }
.reports-main { min-width: 0; }
@media (max-width: 760px) {
  .reports-layout { grid-template-columns: minmax(0, 1fr); gap: 14px; }
}
@media (max-width: 600px) {
  .reports-page { width: min(100% - 28px, 1280px); }
  .reports-page .panel-top { display: flex; justify-content: space-between; }
  .reports-page .panel-top .grow { display: block; }
}
</style>
