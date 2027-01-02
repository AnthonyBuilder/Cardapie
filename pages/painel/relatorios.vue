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
        <aside class="reports-sidebar">
          <div class="reports-sidebar-heading"><span>SEUS RELATÓRIOS</span><strong>Explore seus dados</strong></div>
          <nav class="reports-nav" aria-label="Seções dos relatórios">
            <button v-for="section in sections" :key="section.id" type="button" :class="{ active: activeSection === section.id }" :aria-pressed="activeSection === section.id" @click="selectSection(section.id)">
              <AppIcon :name="section.icon" /><span>{{ section.label }}</span>
            </button>
          </nav>
          <p class="reports-sidebar-hint">Escolha uma seção para acompanhar seu negócio.</p>
        </aside>
        <div class="reports-main">
          <OrdersReport v-show="activeSection !== 'history'" :section="activeSection" />
          <SalesHistory v-if="historyVisited" v-show="activeSection === 'history'" />
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.panel-section-heading h1 { margin: 8px 0 4px; font-size: 1.5rem; }
.reports-page { width: min(100% - 48px, 1280px); }
.reports-layout { display: grid; grid-template-columns: 218px minmax(0, 1fr); align-items: start; gap: 20px; }
.reports-sidebar { position: sticky; top: 100px; display: grid; gap: 16px; padding: 18px 12px; border: 1px solid #f0e2e0; border-radius: 16px; background: #fff; }
.reports-sidebar-heading { display: grid; gap: 4px; padding: 0 10px; }
.reports-sidebar-heading span { color: #a67173; font-size: .62rem; font-weight: 800; letter-spacing: .1em; }
.reports-sidebar-heading strong { color: #49383b; font-size: .9rem; }
.reports-nav { display: grid; gap: 4px; }
.reports-nav button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 10px 12px; border: 0; border-radius: 10px; background: transparent; color: #705d60; text-align: left; font-size: .8rem; font-weight: 700; cursor: pointer; }
.reports-nav button:hover { background: #faf1ef; }
.reports-nav button.active { background: #b93e48; color: #fff; }
.reports-nav .app-icon { width: 18px; height: 18px; flex: none; }
.reports-sidebar-hint { margin: 0; padding: 12px 10px 0; border-top: 1px solid #f2e8e6; color: #8d7b7d; font-size: .72rem; line-height: 1.5; }
.reports-main { min-width: 0; }
@media (max-width: 760px) {
  .reports-layout { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .reports-sidebar { position: static; gap: 10px; padding: 14px; }
  .reports-nav { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
  .reports-nav button { justify-content: center; gap: 6px; padding: 9px 5px; text-align: center; font-size: .72rem; }
  .reports-nav .app-icon { width: 16px; height: 16px; }
  .reports-sidebar-hint { display: none; }
}
@media (max-width: 600px) {
  .reports-page { width: min(100% - 28px, 1280px); }
  .reports-page .panel-top { display: flex; justify-content: space-between; }
  .reports-page .panel-top .grow { display: block; }
}
@media (max-width: 370px) {
  .reports-nav { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
