<script setup lang="ts">
import type { Expense } from '../utils/management'

interface Report {
  since: number
  until: number
  count: number
  total: number
  paid: number
  average: number
  products: { name: string; quantity: number }[]
  revenue: number
  legacyPayments: number
  expenseTotal: number
  expenses: Expense[]
  orderPayments: { method: 'pix' | 'combinar'; status: 'pendente' | 'pago'; count: number; total: number }[]
}

const brazilDate = (time: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(time)
const from = ref(brazilDate(Date.now() - 29 * 86_400_000))
const to = ref(brazilDate(Date.now()))
const expense = reactive({ description: '', amount: '', date: brazilDate(Date.now()) })
const report = ref<Report | null>(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const expanded = ref(true)
const message = (e: unknown, fallback: string) => {
  const data = typeof e === 'object' && e && 'data' in e ? e.data : null
  return typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
    ? data.statusMessage : fallback
}
async function loadReport() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    report.value = await $fetch<Report>('/api/orders/report', { query: { from: from.value, to: to.value } })
  } catch (e: unknown) {
    error.value = message(e, 'Não foi possível carregar o relatório.')
  } finally {
    loading.value = false
  }
}
async function addExpense() {
  if (saving.value || loading.value) return
  const amount = Math.round(Number(expense.amount.replace(',', '.')) * 100)
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(expense.amount) || !Number.isSafeInteger(amount) || amount < 1 || amount > 100_000_000) {
    error.value = 'Informe um valor válido para a despesa.'
    return
  }
  saving.value = true
  error.value = ''
  try {
    await $fetch('/api/expenses', { method: 'POST', body: { description: expense.description, amount, date: expense.date } })
    expense.description = ''
    expense.amount = ''
    await loadReport()
  } catch (e: unknown) {
    error.value = message(e, 'Não foi possível salvar a despesa.')
  } finally {
    saving.value = false
  }
}
async function deleteExpense(item: Expense) {
  if (saving.value || loading.value || !confirm(`Excluir a despesa "${item.description}"?`)) return
  saving.value = true
  error.value = ''
  try {
    await $fetch(`/api/expenses/${item.id}`, { method: 'DELETE' })
    await loadReport()
  } catch (e: unknown) {
    error.value = message(e, 'Não foi possível excluir a despesa.')
  } finally {
    saving.value = false
  }
}
onMounted(() => { void loadReport() })
</script>

<template>
  <section class="card report-card">
    <button type="button" class="report-toggle" :aria-expanded="expanded" aria-controls="orders-report-details" @click="expanded = !expanded">
      <span class="report-heading">
        <span class="section-kicker">RELATÓRIO PRO</span>
        <strong>Relatórios e despesas</strong>
        <small>Pedidos, recebimentos, despesas e produtos</small>
      </span>
      <span class="report-toggle-label">{{ expanded ? 'Recolher' : 'Expandir' }} <AppIcon name="chevron" :class="{ expanded }" /></span>
    </button>
    <p v-if="error && !expanded" class="error" role="alert">{{ error }} Expanda o relatório para tentar novamente.</p>
    <div v-show="expanded" id="orders-report-details" class="report-content">
      <form class="report-toolbar" @submit.prevent="loadReport">
        <label>De <input v-model="from" type="date" required></label>
        <label>Até <input v-model="to" type="date" required></label>
        <button type="submit" class="btn small" :disabled="loading || saving">{{ loading ? 'Atualizando…' : 'Consultar período' }}</button>
      </form>
      <p class="report-explanation">Período de até 365 dias, no horário de Brasília.</p>
      <p v-if="loading && !report" class="muted" role="status">Carregando relatório…</p>
      <p v-if="error" class="error" role="alert">{{ error }}<template v-if="report"> Os dados abaixo são da última consulta bem-sucedida.</template></p>
      <template v-if="report">
        <div class="report-metrics">
          <div class="report-metric"><span>Pedidos</span><strong>{{ report.count }}</strong><small>Sem cancelados</small></div>
          <div class="report-metric"><span>Total em pedidos</span><strong>{{ formatBrl(report.total) }}</strong><small>Inclui entrega</small></div>
          <div class="report-metric"><span>Pagos entre os pedidos</span><strong>{{ formatBrl(report.paid) }}</strong><small>Pedido feito no período</small></div>
          <div class="report-metric"><span>Ticket médio</span><strong>{{ formatBrl(report.average) }}</strong><small>Total ÷ pedidos</small></div>
        </div>
        <p class="report-explanation">Pedidos cancelados não são contabilizados. O total em pedidos não indica necessariamente o valor recebido.</p>
        <div class="report-metrics">
          <div class="report-metric"><span>Pagamentos confirmados</span><strong>{{ formatBrl(report.revenue) }}</strong><small>Data da confirmação</small></div>
          <div class="report-metric"><span>Despesas registradas</span><strong>{{ formatBrl(report.expenseTotal) }}</strong><small>Data informada</small></div>
          <div class="report-metric"><span>Diferença</span><strong>{{ formatBrl(report.revenue - report.expenseTotal) }}</strong><small>Não é lucro contábil</small></div>
        </div>
        <p v-if="report.legacyPayments" class="report-explanation">{{ report.legacyPayments }} pagamento(s) antigo(s) sem data de confirmação usam a data do pedido como aproximação.</p>
        <section class="report-products">
          <h4>Pagamento dos pedidos do período</h4>
          <p v-for="payment in report.orderPayments" :key="`${payment.method}-${payment.status}`">
            {{ payment.method === 'pix' ? 'Pix' : 'A combinar' }} · {{ payment.status === 'pago' ? 'Pago' : 'Pendente' }}: {{ payment.count }} pedido(s) · {{ formatBrl(payment.total) }}
          </p>
        </section>
        <section class="report-products">
          <h4>Produtos pedidos</h4>
          <p v-if="!report.products.length" class="muted">Nenhum pedido no período.</p>
          <ol v-else>
            <li v-for="(product, index) in report.products" :key="index"><div class="report-product-row"><span>{{ product.name }}</span><strong>{{ product.quantity }} {{ product.quantity === 1 ? 'unidade' : 'unidades' }}</strong></div></li>
          </ol>
        </section>
        <section class="report-products">
          <h4>Despesas</h4>
          <form class="expense-form" @submit.prevent="addExpense">
            <label>Descrição <input v-model.trim="expense.description" maxlength="120" required></label>
            <label>Valor (R$) <input v-model.trim="expense.amount" inputmode="decimal" placeholder="0,00" required></label>
            <label>Data <input v-model="expense.date" type="date" required></label>
            <button type="submit" class="btn small primary" :disabled="saving || loading">{{ saving ? 'Salvando…' : 'Adicionar despesa' }}</button>
          </form>
          <p v-if="!report.expenses.length" class="muted">Nenhuma despesa neste período.</p>
          <ul v-else class="expense-list">
            <li v-for="item in report.expenses" :key="item.id">
              <span>{{ item.description }} · {{ item.date.split('-').reverse().join('/') }} · {{ formatBrl(item.amount) }}</span>
              <button type="button" class="btn small danger" :disabled="saving || loading" @click="deleteExpense(item)">Excluir</button>
            </li>
          </ul>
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
.expense-form { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; margin-bottom: 14px; }
.expense-form label { flex: 1 1 150px; }
.expense-list { display: grid; gap: 8px; padding: 0; list-style: none; }
.expense-list li { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.report-card > .error { margin: 0 24px 20px; }
@media (max-width: 700px) { .report-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 480px) {
  .report-toggle { padding: 16px; }
  .report-content { padding: 0 16px 16px; }
  .report-toolbar .btn { width: 100%; }
}
</style>
