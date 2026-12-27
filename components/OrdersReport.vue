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
async function loadReport() {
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
  <section class="card form">
    <div class="panel-section-heading">
      <div><span class="section-kicker">RELATÓRIO PRO</span><h3>Últimos 30 dias</h3></div>
      <button type="button" class="btn small" :disabled="loading" @click="loadReport">{{ loading ? 'Atualizando…' : 'Atualizar relatório' }}</button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <template v-if="report">
      <p class="muted">De {{ new Date(report.since).toLocaleString('pt-BR') }} até {{ new Date(report.until).toLocaleString('pt-BR') }}. Pedidos cancelados não são contabilizados.</p>
      <p><strong>{{ report.count }}</strong> pedidos · <strong>{{ formatBrl(report.total) }}</strong> em pedidos · Ticket médio <strong>{{ formatBrl(report.average) }}</strong></p>
      <p>Marcados como pagos: <strong>{{ formatBrl(report.paid) }}</strong>. Os pagamentos são confirmados manualmente.</p>
      <div v-if="report.products.length"><strong>Produtos mais pedidos</strong><ul><li v-for="(product, index) in report.products" :key="index">{{ product.name }} · {{ product.quantity }} unidade(s)</li></ul></div>
      <p v-else class="muted">Nenhum pedido no período.</p>
    </template>
  </section>
</template>
