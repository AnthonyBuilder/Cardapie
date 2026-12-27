<script setup lang="ts">
interface Report {
  since: number
  until: number
  count: number
  total: number
  paid: number
  average: number
  products: { name: string; quantity: number }[]
}

const report = ref<Report | null>(null)
const loading = ref(false)
const error = ref('')
const expanded = ref(true)
async function loadReport() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    report.value = await $fetch<Report>('/api/orders/report')
  } catch (e: unknown) {
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage : 'Não foi possível carregar o relatório.'
  } finally {
    loading.value = false
  }
}
onMounted(() => { void loadReport() })
</script>

<template>
  <section class="card report-card">
    <button type="button" class="report-toggle" :aria-expanded="expanded" aria-controls="orders-report-details" @click="expanded = !expanded">
      <span class="report-heading">
        <span class="section-kicker">RELATÓRIO PRO</span>
        <strong>Resumo dos últimos 30 dias</strong>
        <small>Pedidos, valores e produtos mais pedidos</small>
      </span>
      <span class="report-toggle-label">{{ expanded ? 'Recolher' : 'Expandir' }} <AppIcon name="chevron" :class="{ expanded }" /></span>
    </button>
    <p v-if="error && !expanded" class="error" role="alert">{{ error }} Expanda o relatório para tentar novamente.</p>
    <div v-show="expanded" id="orders-report-details" class="report-content">
      <div class="report-toolbar">
        <p v-if="report" class="muted">De {{ new Date(report.since).toLocaleString('pt-BR') }} até {{ new Date(report.until).toLocaleString('pt-BR') }}</p>
        <p v-else class="muted">Consulta dos últimos 30 dias.</p>
        <button type="button" class="btn small" :disabled="loading" @click="loadReport">{{ loading ? 'Atualizando…' : 'Atualizar relatório' }}</button>
      </div>
      <p v-if="loading && !report" class="muted" role="status">Carregando relatório…</p>
      <p v-if="error" class="error" role="alert">{{ error }}<template v-if="report"> Os dados abaixo são da última consulta bem-sucedida.</template></p>
      <template v-if="report">
        <div class="report-metrics">
          <div class="report-metric"><span>Pedidos</span><strong>{{ report.count }}</strong><small>Sem cancelados</small></div>
          <div class="report-metric"><span>Total em pedidos</span><strong>{{ formatBrl(report.total) }}</strong><small>Inclui entrega</small></div>
          <div class="report-metric"><span>Marcados como pagos</span><strong>{{ formatBrl(report.paid) }}</strong><small>Confirmados manualmente</small></div>
          <div class="report-metric"><span>Ticket médio</span><strong>{{ formatBrl(report.average) }}</strong><small>Total ÷ pedidos</small></div>
        </div>
        <p class="report-explanation">Pedidos cancelados não são contabilizados. O total em pedidos não indica necessariamente o valor recebido.</p>
        <section class="report-products">
          <h4>Produtos mais pedidos</h4>
          <p v-if="!report.products.length" class="muted">Nenhum pedido no período.</p>
          <ol v-else>
            <li v-for="(product, index) in report.products" :key="index"><div class="report-product-row"><span>{{ product.name }}</span><strong>{{ product.quantity }} {{ product.quantity === 1 ? 'unidade' : 'unidades' }}</strong></div></li>
          </ol>
        </section>
      </template>
    </div>
  </section>
</template>

<style scoped>
.report-card { padding: 0; overflow: hidden; }
.report-toggle { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 20px 24px; border: 0; background: transparent; color: var(--fg); text-align: left; cursor: pointer; }
.report-heading { display: grid; gap: 4px; min-width: 0; }
.report-heading > strong { font-size: 1.05rem; }
.report-heading small { color: var(--muted); font-size: .78rem; }
.report-toggle-label { display: inline-flex; align-items: center; gap: 6px; flex: none; color: var(--brand); font-size: .78rem; font-weight: 700; }
.report-toggle-label .app-icon { width: 16px; height: 16px; transition: transform .18s; }
.report-toggle-label .expanded { transform: rotate(180deg); }
.report-content { display: grid; gap: 16px; padding: 0 24px 24px; }
.report-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding-top: 16px; border-top: 1px solid var(--line); }
.report-toolbar p, .report-explanation, .report-products p { margin: 0; font-size: .8rem; }
.report-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.report-metric { display: grid; align-content: start; gap: 5px; padding: 14px; border: 1px solid var(--line); border-radius: 12px; background: #faf7f6; }
.report-metric span, .report-metric small { color: var(--muted); font-size: .72rem; }
.report-metric strong { font-size: 1.1rem; overflow-wrap: anywhere; }
.report-explanation { color: var(--muted); }
.report-products { padding-top: 14px; border-top: 1px solid var(--line); }
.report-products h4 { margin: 0 0 10px; font-size: .9rem; }
.report-products ol { display: grid; gap: 8px; margin: 0; padding-left: 22px; }
.report-products li { padding-left: 3px; font-size: .83rem; }
.report-product-row { display: flex; justify-content: space-between; gap: 12px; }
.report-products li span { overflow-wrap: anywhere; }
.report-products li strong { flex: none; color: var(--muted); font-size: .76rem; }
.report-card > .error { margin: 0 24px 20px; }
@media (max-width: 700px) { .report-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 480px) {
  .report-toggle { padding: 16px; }
  .report-content { padding: 0 16px 16px; }
  .report-toolbar .btn { width: 100%; }
}
</style>
