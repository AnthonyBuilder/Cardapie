<script setup lang="ts">
import type { Expense } from '../utils/management'
import { paymentMethodLabel, type PaymentMethod } from '../utils/payments'
import { ORDER_STATUSES, type OrderStatus } from '../utils/orders'
import { filterReportOrders, type ReportOrder } from '../utils/reports'

interface Report {
  since: number
  until: number
  count: number
  total: number
  paid: number
  average: number
  products: { name: string; quantity: number }[]
  orderList: ReportOrder[]
  revenue: number
  deliveryRevenue: number
  deliveryCount: number
  legacyPayments: number
  expenseTotal: number
  expenses: Expense[]
  financeChart: {
    weekly: { key: string; label: string; revenue: number; expenses: number }[]
    monthly: { key: string; label: string; revenue: number; expenses: number }[]
  }
  orderStatuses: { status: string; label: string; count: number }[]
  orderPayments: { method: PaymentMethod; status: 'pendente' | 'pago'; count: number; total: number }[]
}

const brazilDate = (time: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(time)
const from = ref(brazilDate(Date.now() - 29 * 86_400_000))
const to = ref(brazilDate(Date.now()))
const expense = reactive({ description: '', amount: '', date: brazilDate(Date.now()) })
const report = ref<Report | null>(null)
const statusDraft = ref<OrderStatus | ''>('')
const selectedStatus = ref<OrderStatus | ''>('')
const page = ref(1)
const openOrderId = ref('')
const pageSize = 10
const filteredOrders = computed(() => filterReportOrders(report.value?.orderList ?? [], selectedStatus.value))
const pageCount = computed(() => Math.max(1, Math.ceil(filteredOrders.value.count / pageSize)))
const visibleOrders = computed(() => filteredOrders.value.orders.slice((page.value - 1) * pageSize, page.value * pageSize))
const dateFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const expanded = ref(true)
const chartGranularity = ref<'weekly' | 'monthly'>('monthly')
const chartPoints = computed(() => report.value?.financeChart?.[chartGranularity.value] ?? [])
const chartMax = computed(() => {
  const values = chartPoints.value.flatMap((point) => [point.revenue, point.expenses])
  return Math.max(1, ...values)
})
const chartHeight = (value: number) => `${Math.max(value ? 8 : 2, Math.round(value / chartMax.value * 100))}%`
const chartSummary = computed(() => {
  const revenue = chartPoints.value.reduce((sum, point) => sum + point.revenue, 0)
  const expenses = chartPoints.value.reduce((sum, point) => sum + point.expenses, 0)
  const periods = chartPoints.value.length
  return {
    revenue,
    expenses,
    balance: revenue - expenses,
    averageRevenue: periods ? Math.round(revenue / periods) : 0,
  }
})
const chartAxisLabel = (ratio: number) => formatBrl(Math.round(chartMax.value * ratio))
const message = (e: unknown, fallback: string) => {
  const data = typeof e === 'object' && e && 'data' in e ? e.data : null
  return typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
    ? data.statusMessage : fallback
}
async function loadReport() {
  if (loading.value) return
  const status = statusDraft.value
  loading.value = true
  error.value = ''
  try {
    report.value = await $fetch<Report>('/api/orders/report', { query: { from: from.value, to: to.value } })
    selectedStatus.value = status
    page.value = 1
    openOrderId.value = ''
  } catch (e: unknown) {
    error.value = message(e, 'Não foi possível carregar o relatório.')
  } finally {
    loading.value = false
  }
}
function changePage(next: number) {
  page.value = Math.max(1, Math.min(next, pageCount.value))
  openOrderId.value = ''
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
  <section class="card report-card management-card" :class="{ 'is-expanded': expanded }">
    <button type="button" class="report-toggle" :aria-expanded="expanded" aria-controls="orders-report-details" @click="expanded = !expanded">
      <span class="report-heading-wrap">
        <span class="report-heading-icon"><AppIcon name="chart" /></span>
        <span class="report-heading">
          <span class="report-eyebrow">GESTÃO DO RESTAURANTE <span>PRO</span></span>
          <strong>Relatórios e despesas</strong>
          <small>Acompanhe seus pedidos e suas finanças</small>
        </span>
      </span>
      <span class="report-toggle-label">{{ expanded ? 'Recolher' : 'Expandir' }} <AppIcon name="chevron" :class="{ expanded }" /></span>
    </button>
    <p v-if="error && !expanded" class="error" role="alert">{{ error }} Expanda o relatório para tentar novamente.</p>
    <div id="orders-report-details" :inert="!expanded" :aria-hidden="!expanded">
      <Transition name="disclosure">
        <div v-show="expanded" class="disclosure-panel">
          <div class="disclosure-inner">
    <div class="report-content">
      <form class="report-toolbar" @submit.prevent="loadReport">
        <div class="report-toolbar-title">
          <strong>Período da consulta</strong>
          <small>Até 365 dias · horário de Brasília</small>
        </div>
        <div class="report-toolbar-fields">
          <label>De <input v-model="from" type="date" required></label>
          <label>Até <input v-model="to" type="date" required></label>
          <label>Situação da tabela
            <select v-model="statusDraft">
              <option value="">Todas</option>
              <option v-for="(label, status) in ORDER_STATUSES" :key="status" :value="status">{{ label }}</option>
            </select>
          </label>
          <button type="submit" class="btn small primary" :disabled="loading || saving"><AppIcon name="search" /> {{ loading ? 'Atualizando…' : 'Filtrar' }}</button>
        </div>
      </form>
      <p v-if="loading && !report" class="muted" role="status">Carregando relatório…</p>
      <p v-if="error" class="error" role="alert">{{ error }}<template v-if="report"> Os dados abaixo são da última consulta bem-sucedida.</template></p>
      <template v-if="report">
        <section class="report-order-table-section" aria-labelledby="report-order-table-title">
          <div class="report-section-heading"><div><h3 id="report-order-table-title">Pedidos no período</h3><p>A situação selecionada afeta esta tabela e seus totais.</p></div></div>
          <div class="report-table-metrics">
            <div class="report-table-metric highlight"><span>Pedidos encontrados</span><strong>{{ filteredOrders.count }}</strong><small>Inclui cancelados</small></div>
            <div class="report-table-metric"><span>Total em pedidos</span><strong>{{ formatBrl(filteredOrders.total) }}</strong><small>Sem cancelados · não representa necessariamente recebimentos</small></div>
          </div>
          <p v-if="!filteredOrders.count" class="report-empty">Nenhum pedido encontrado para os filtros selecionados.</p>
          <template v-else>
            <div class="report-table-scroll" role="region" aria-label="Tabela de pedidos; role horizontalmente para ver todas as colunas" tabindex="0">
              <table class="report-table">
                <thead><tr><th scope="col">Código</th><th scope="col">Cliente</th><th scope="col">Total</th><th scope="col">Data</th><th scope="col">Horário</th><th scope="col">Situação</th><th scope="col">Ações</th></tr></thead>
                <tbody v-for="order in visibleOrders" :key="order.id">
                  <tr>
                    <td><strong>#{{ order.id.slice(0, 8).toUpperCase() }}</strong></td>
                    <td>{{ order.customerName }}</td>
                    <td>{{ formatBrl(order.total) }}</td>
                    <td><time :datetime="new Date(order.createdAt).toISOString()">{{ dateFormat.format(order.createdAt) }}</time></td>
                    <td>{{ timeFormat.format(order.createdAt) }}</td>
                    <td><OrderStatusBadge :status="order.status" :mode="order.mode" /></td>
                    <td><button type="button" class="btn small report-view-button" :aria-expanded="openOrderId === order.id" :aria-controls="`report-order-${order.id}`" :aria-label="`${openOrderId === order.id ? 'Fechar' : 'Ver'} detalhes do pedido ${order.id.slice(0, 8).toUpperCase()}`" @click="openOrderId = openOrderId === order.id ? '' : order.id">{{ openOrderId === order.id ? 'Fechar' : 'Ver' }}</button></td>
                  </tr>
                  <tr v-show="openOrderId === order.id" :id="`report-order-${order.id}`" class="report-order-details">
                    <td colspan="7"><strong>Itens do pedido</strong><ul><li v-for="(item, index) in order.items" :key="index">{{ item.qty }}× {{ item.name }}</li></ul></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="report-table-pagination">
              <span>{{ filteredOrders.count }} {{ filteredOrders.count === 1 ? 'pedido encontrado' : 'pedidos encontrados' }}</span>
              <div><button type="button" class="btn small" :disabled="page === 1" @click="changePage(page - 1)">Anterior</button><span aria-live="polite">Página {{ page }} de {{ pageCount }}</span><button type="button" class="btn small" :disabled="page === pageCount" @click="changePage(page + 1)">Próxima</button></div>
            </div>
          </template>
        </section>
        <section class="report-section" aria-labelledby="report-orders-title">
          <div class="report-section-heading">
            <div><h3 id="report-orders-title">Visão dos pedidos</h3><p>Todos os pedidos feitos no período selecionado, independentemente do filtro da tabela</p></div>
          </div>
          <div class="report-metrics report-metrics-orders">
            <div class="report-metric"><span>Pedidos</span><strong>{{ report.count }}</strong><small>Sem cancelados</small></div>
            <div class="report-metric"><span>Total em pedidos</span><strong>{{ formatBrl(report.total) }}</strong><small>Inclui entrega</small></div>
            <div class="report-metric"><span>Pagos entre os pedidos</span><strong>{{ formatBrl(report.paid) }}</strong><small>Pedido feito no período</small></div>
            <div class="report-metric"><span>Ticket médio</span><strong>{{ formatBrl(report.average) }}</strong><small>Total ÷ pedidos</small></div>
          </div>
          <p class="report-explanation">Pedidos cancelados não são contabilizados. O total em pedidos não indica necessariamente o valor recebido.</p>
        </section>
        <section class="report-section" aria-labelledby="report-status-title">
          <div class="report-section-heading">
            <div><h3 id="report-status-title">Pedidos por situação</h3><p>Situação atual dos pedidos feitos no período, incluindo cancelados</p></div>
          </div>
          <div class="report-metrics report-metrics-status">
            <div v-for="status in report.orderStatuses" :key="status.status" class="report-metric">
              <span>{{ status.label }}</span><strong>{{ status.count }}</strong>
            </div>
          </div>
        </section>
        <section class="report-section" aria-labelledby="report-finance-title">
          <div class="report-section-heading">
            <div><h3 id="report-finance-title">Resumo financeiro</h3><p>Recebimentos confirmados e despesas no período</p></div>
          </div>
          <div class="report-metrics report-metrics-finance">
            <div class="report-metric finance-revenue"><span>Pagamentos confirmados</span><strong>{{ formatBrl(report.revenue) }}</strong><small>Data da confirmação</small></div>
            <div class="report-metric finance-delivery"><span>Taxas de entrega em pedidos pagos</span><strong>{{ formatBrl(report.deliveryRevenue) }}</strong><small>Antes dos descontos · {{ report.deliveryCount }} {{ report.deliveryCount === 1 ? 'pedido' : 'pedidos' }}</small></div>
            <div class="report-metric"><span>Despesas registradas</span><strong>{{ formatBrl(report.expenseTotal) }}</strong><small>Data informada</small></div>
            <div class="report-metric finance-balance"><span>Diferença</span><strong>{{ formatBrl(report.revenue - report.expenseTotal) }}</strong><small>Não é lucro contábil</small></div>
          </div>
          <p v-if="report.legacyPayments" class="report-explanation report-legacy"><AppIcon name="clock" /> <span>{{ report.legacyPayments }} pagamento(s) antigo(s) sem data de confirmação usam a data do pedido como aproximação.</span></p>
        </section>
        <section class="report-section report-chart-section" aria-labelledby="report-chart-title">
          <div class="report-section-heading report-chart-heading">
            <div><h3 id="report-chart-title">Gráfico financeiro</h3><p>Recebimentos confirmados e despesas por período</p></div>
            <div class="chart-switch" aria-label="Agrupamento do gráfico">
              <button type="button" :class="{ active: chartGranularity === 'weekly' }" :aria-pressed="chartGranularity === 'weekly'" @click="chartGranularity = 'weekly'">Semanal</button>
              <button type="button" :class="{ active: chartGranularity === 'monthly' }" :aria-pressed="chartGranularity === 'monthly'" @click="chartGranularity = 'monthly'">Mensal</button>
            </div>
          </div>
          <div class="finance-chart">
            <div class="chart-legend" aria-hidden="true">
              <span><i class="legend-revenue"></i>Recebimentos</span>
              <span><i class="legend-expense"></i>Despesas</span>
            </div>
            <div class="chart-summary">
              <div><span>Receita no período</span><strong class="summary-revenue">{{ formatBrl(chartSummary.revenue) }}</strong></div>
              <div><span>Despesas no período</span><strong class="summary-expense">{{ formatBrl(chartSummary.expenses) }}</strong></div>
              <div><span>Saldo do período</span><strong :class="{ 'summary-negative': chartSummary.balance < 0 }">{{ formatBrl(chartSummary.balance) }}</strong></div>
              <div><span>Média por {{ chartGranularity === 'weekly' ? 'semana' : 'mês' }}</span><strong>{{ formatBrl(chartSummary.averageRevenue) }}</strong></div>
            </div>
            <div v-if="!chartPoints.length" class="report-empty">Nenhum período disponível para o gráfico.</div>
            <div v-else class="chart-scroll" role="img" :aria-label="`Gráfico ${chartGranularity === 'weekly' ? 'semanal' : 'mensal'} de recebimentos e despesas`">
              <div class="chart-with-axis">
                <div class="chart-axis" aria-hidden="true">
                  <span>{{ chartAxisLabel(1) }}</span>
                  <span>{{ chartAxisLabel(.75) }}</span>
                  <span>{{ chartAxisLabel(.5) }}</span>
                  <span>{{ chartAxisLabel(.25) }}</span>
                  <span>{{ chartAxisLabel(0) }}</span>
                </div>
                <div class="chart-bars" :style="{ '--chart-count': chartPoints.length }">
                  <div v-for="point in chartPoints" :key="point.key" class="chart-column">
                    <div class="chart-values">
                      <div class="chart-bar-wrap">
                        <span class="chart-value">{{ formatBrl(point.revenue) }}</span>
                        <span class="chart-bar revenue" :style="{ height: chartHeight(point.revenue) }" :title="`Recebimentos: ${formatBrl(point.revenue)}`"></span>
                      </div>
                      <div class="chart-bar-wrap">
                        <span class="chart-value">{{ formatBrl(point.expenses) }}</span>
                        <span class="chart-bar expense" :style="{ height: chartHeight(point.expenses) }" :title="`Despesas: ${formatBrl(point.expenses)}`"></span>
                      </div>
                    </div>
                    <span class="chart-label">{{ point.label }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <div class="report-details-grid">
          <section class="report-detail-card" aria-labelledby="report-payments-title">
            <div class="report-detail-heading">
              <span class="report-detail-icon"><AppIcon name="check" /></span>
              <div><h3 id="report-payments-title">Pagamentos dos pedidos</h3><p>Situação dos pedidos feitos no período</p></div>
            </div>
            <ul class="payment-list">
              <li v-for="payment in report.orderPayments" :key="`${payment.method}-${payment.status}`" class="payment-row">
                <span class="payment-info">
                  <strong>{{ paymentMethodLabel(payment.method) }}</strong>
                  <span v-if="payment.method !== 'sem_pagamento'" class="payment-badge" :class="payment.status">{{ payment.status === 'pago' ? 'Pago' : 'Pendente' }}</span>
                </span>
                <span class="payment-value"><strong>{{ formatBrl(payment.total) }}</strong><small>{{ payment.count }} {{ payment.count === 1 ? 'pedido' : 'pedidos' }}</small></span>
              </li>
            </ul>
          </section>
          <section class="report-detail-card" aria-labelledby="report-products-title">
            <div class="report-detail-heading">
              <span class="report-detail-icon"><AppIcon name="orders" /></span>
              <div><h3 id="report-products-title">Produtos pedidos</h3><p>Mais pedidos no período</p></div>
            </div>
            <p v-if="!report.products.length" class="report-empty">Nenhum pedido no período.</p>
            <ol v-else class="product-list">
              <li v-for="(product, index) in report.products" :key="index">
                <span class="product-rank" aria-hidden="true">{{ index + 1 }}</span>
                <span class="product-name">{{ product.name }}</span>
                <strong>{{ product.quantity }} {{ product.quantity === 1 ? 'unidade' : 'unidades' }}</strong>
              </li>
            </ol>
          </section>
        </div>
        <section class="report-detail-card report-expenses" aria-labelledby="report-expenses-title">
          <div class="report-detail-heading">
            <span class="report-detail-icon"><AppIcon name="chart" /></span>
            <div><h3 id="report-expenses-title">Despesas</h3><p>Registre e acompanhe os gastos do restaurante</p></div>
          </div>
          <form class="expense-form" @submit.prevent="addExpense">
            <label>Descrição <input v-model.trim="expense.description" maxlength="120" required></label>
            <label>Valor (R$) <input v-model.trim="expense.amount" inputmode="decimal" placeholder="0,00" required></label>
            <label>Data <input v-model="expense.date" type="date" required></label>
            <button type="submit" class="btn small primary" :disabled="saving || loading"><AppIcon name="plus" /> {{ saving ? 'Salvando…' : 'Adicionar despesa' }}</button>
          </form>
          <p v-if="!report.expenses.length" class="report-empty">Nenhuma despesa registrada neste período.</p>
          <ul v-else class="expense-list">
            <li v-for="item in report.expenses" :key="item.id">
              <span class="expense-info"><strong>{{ item.description }}</strong><small>{{ item.date.split('-').reverse().join('/') }}</small></span>
              <strong class="expense-amount">{{ formatBrl(item.amount) }}</strong>
              <button type="button" class="btn small danger" :disabled="saving || loading" :aria-label="`Excluir despesa ${item.description}`" @click="deleteExpense(item)">Excluir</button>
            </li>
          </ul>
        </section>
      </template>
    </div>
          </div>
        </div>
      </Transition>
    </div>
  </section>
</template>

<style scoped>
.report-card { padding: 0; overflow: hidden; }
.report-toggle { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 22px 24px; border: 0; background: transparent; color: var(--fg); text-align: left; cursor: pointer; }
.report-heading-wrap { display: flex; align-items: center; gap: 14px; min-width: 0; }
.report-heading-icon, .report-detail-icon { display: grid; place-items: center; flex: none; width: 46px; height: 46px; border-radius: 14px; background: #fae9e7; color: #b94a51; }
.report-heading-icon .app-icon { width: 22px; height: 22px; }
.report-heading { display: grid; gap: 3px; min-width: 0; }
.report-eyebrow { color: #a45b59; font-size: .62rem; font-weight: 800; letter-spacing: .1em; }
.report-eyebrow span { display: inline-block; margin-left: 4px; padding: 2px 6px; border-radius: 5px; background: #f8e4de; color: #a43e45; letter-spacing: .04em; }
.report-heading > strong { font-size: 1.12rem; }
.report-heading small { color: var(--muted); font-size: .8rem; }
.report-toggle-label { display: inline-flex; align-items: center; gap: 6px; flex: none; color: var(--brand); font-size: .78rem; font-weight: 700; }
.report-toggle-label .app-icon { width: 16px; height: 16px; transition: transform .18s; }
.report-toggle-label .expanded { transform: rotate(180deg); }
.report-content { display: grid; gap: 24px; padding: 0 24px 24px; }
.report-toolbar { display: flex; align-items: end; justify-content: space-between; flex-wrap: wrap; gap: 16px; padding: 18px; border: 1px solid #f0e2e0; border-radius: 14px; background: #fcf8f7; }
.report-toolbar-title { display: grid; gap: 3px; align-self: center; }
.report-toolbar-title strong { font-size: .88rem; }
.report-toolbar-title small { color: #806f71; font-size: .75rem; }
.report-toolbar-fields { display: flex; align-items: end; flex-wrap: wrap; gap: 10px; }
.report-toolbar-fields label, .expense-form label { margin: 0; color: #67575a; font-size: .76rem; }
.report-toolbar-fields input, .report-toolbar-fields select { min-width: 0; }
.report-order-table-section { display: grid; gap: 14px; min-width: 0; }
.report-table-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.report-table-metric { display: grid; align-content: start; gap: 5px; min-width: 0; padding: 18px; border: 1px solid #ecdcd9; border-radius: 14px; background: #fff8f6; }
.report-table-metric span { color: #705b5e; font-size: .78rem; font-weight: 700; }
.report-table-metric strong { font-size: clamp(1.25rem, 3vw, 1.7rem); line-height: 1.2; overflow-wrap: anywhere; }
.report-table-metric small { color: #806f71; font-size: .71rem; }
.report-table-metric.highlight { border-color: #b94a51; background: linear-gradient(120deg, #a93642, #c55d61); color: #fff; }
.report-table-metric.highlight span, .report-table-metric.highlight small { color: #fff4f1; }
.report-table-scroll { max-width: 100%; overflow-x: auto; border: 1px solid #f0e2e0; border-radius: 12px; }
.report-table { width: 100%; min-width: 760px; border-collapse: collapse; text-align: left; }
.report-table th, .report-table td { padding: 12px; border-bottom: 1px solid #f1e7e5; font-size: .76rem; vertical-align: middle; }
.report-table th { background: #f9f2f0; color: #6d595c; font-weight: 700; }
.report-table tbody:nth-of-type(even) > tr:first-child { background: #fdf9f8; }
.report-table td:nth-child(2) { min-width: 140px; overflow-wrap: anywhere; }
.report-table :deep(.order-status-badge) { padding: 5px 8px; border-radius: 7px; font-size: .7rem; font-weight: 700; white-space: nowrap; }
.report-view-button { min-height: 32px; padding: 5px 10px; }
.report-order-details td { background: #fff8f5; color: #67575a; }
.report-order-details ul { display: grid; gap: 4px; margin: 8px 0 0; padding-left: 18px; overflow-wrap: anywhere; }
.report-table-pagination, .report-table-pagination > div { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.report-table-pagination { justify-content: space-between; color: #806f71; font-size: .75rem; }
.report-table-pagination .btn { min-height: 34px; }
.report-section { display: grid; gap: 12px; }
.report-section-heading h3, .report-detail-heading h3 { margin: 0; font-size: .95rem; letter-spacing: -.02em; }
.report-section-heading p, .report-detail-heading p { margin: 4px 0 0; color: #806f71; font-size: .76rem; }
.report-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.report-metrics-finance { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.report-metrics-status { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.report-metric { display: grid; align-content: start; gap: 5px; min-width: 0; padding: 16px; border: 1px solid #f0e6e5; border-radius: 12px; background: #fff; }
.report-metric span { color: #736467; font-size: .75rem; font-weight: 600; }
.report-metric small { color: #806f71; font-size: .7rem; }
.report-metric strong { color: #3e3033; font-size: 1.25rem; line-height: 1.25; letter-spacing: -.03em; overflow-wrap: anywhere; }
.finance-revenue { border-color: #dfebe2; background: #f7fbf7; }
.finance-revenue strong { color: #26734f; }
.finance-delivery { border-color: #e4e5f1; background: #f8f8fc; }
.finance-delivery strong { color: #56538a; }
.finance-balance { border-color: #f2dfda; background: #fff8f6; }
.report-explanation { margin: 0; color: #806f71; font-size: .76rem; line-height: 1.5; }
.report-legacy { display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 9px; background: #fbf6ef; color: #735e43; }
.report-legacy .app-icon { width: 16px; height: 16px; flex: none; margin-top: 1px; }
.report-chart-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.chart-switch { display: inline-flex; padding: 3px; border: 1px solid #eadbd9; border-radius: 9px; background: #fff; }
.chart-switch button { padding: 7px 10px; border: 0; border-radius: 7px; background: transparent; color: #806f71; font-size: .72rem; font-weight: 700; cursor: pointer; }
.chart-switch button.active { background: #b94a51; color: #fff; }
.finance-chart { display: grid; gap: 12px; min-width: 0; padding: 16px; border: 1px solid #f0e6e5; border-radius: 14px; background: #fff; }
.chart-legend { display: flex; justify-content: flex-end; gap: 14px; color: #806f71; font-size: .68rem; }
.chart-legend span { display: inline-flex; align-items: center; gap: 6px; }
.chart-legend i { width: 9px; height: 9px; border-radius: 3px; }
.legend-revenue { background: #3f8a64; }
.legend-expense { background: #c96b70; }
.chart-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.chart-summary > div { display: grid; gap: 4px; min-width: 0; padding: 11px; border: 1px solid #f0e6e5; border-radius: 10px; background: #fcfaf9; }
.chart-summary span { color: #806f71; font-size: .66rem; }
.chart-summary strong { color: #3e3033; font-size: .78rem; overflow-wrap: anywhere; }
.chart-summary .summary-revenue { color: #26734f; }
.chart-summary .summary-expense { color: #a94d52; }
.chart-summary .summary-negative { color: #b44a50; }
.chart-scroll { min-width: 0; overflow-x: auto; }
.chart-with-axis { display: grid; grid-template-columns: 82px minmax(0, 1fr); min-width: 260px; }
.chart-axis { display: grid; grid-template-rows: repeat(5, 1fr); height: 174px; padding: 0 8px 24px 0; color: #806f71; font-size: .58rem; text-align: right; }
.chart-axis span { align-self: start; transform: translateY(-50%); }
.chart-axis span:last-child { align-self: end; }
.chart-bars { display: grid; grid-template-columns: repeat(var(--chart-count), minmax(56px, 1fr)); align-items: end; gap: 8px; min-width: max(100%, calc(var(--chart-count) * 56px)); height: 174px; padding: 8px 4px 24px; border-left: 1px solid #eadfdd; background-image: linear-gradient(to bottom, #eee6e4 1px, transparent 1px); background-size: 100% 25%; }
.chart-column { display: grid; grid-template-rows: 142px 24px; align-items: end; gap: 6px; min-width: 0; text-align: center; }
.chart-values { display: flex; align-items: end; justify-content: center; gap: 5px; height: 142px; }
.chart-bar-wrap { display: grid; grid-template-rows: 28px 112px; justify-items: center; width: 50%; min-width: 0; }
.chart-value { align-self: end; max-width: 100%; color: #806f71; font-size: .52rem; line-height: 1.1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chart-bar { display: block; align-self: end; width: min(18px, 70%); min-height: 2px; border-radius: 5px 5px 0 0; transition: height .18s ease; }
.chart-bar.revenue { background: #3f8a64; }
.chart-bar.expense { background: #c96b70; }
.chart-label { color: #806f71; font-size: .62rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.report-details-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-items: start; }
.report-detail-card { min-width: 0; padding: 18px; border: 1px solid #f0e6e5; border-radius: 14px; background: #fff; }
.report-detail-heading { display: flex; align-items: center; gap: 11px; margin-bottom: 15px; }
.report-detail-icon { width: 36px; height: 36px; border-radius: 10px; }
.report-detail-icon .app-icon { width: 17px; height: 17px; }
.payment-list, .product-list, .expense-list { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
.payment-row, .product-list li, .expense-list li { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 11px 0; border-top: 1px solid #f3edeb; }
.payment-info { display: flex; align-items: center; flex: 1; flex-wrap: wrap; gap: 7px; min-width: 0; }
.payment-info > strong, .product-name, .expense-info strong { font-size: .8rem; overflow-wrap: anywhere; }
.payment-badge { padding: 3px 7px; border-radius: 6px; background: #fbf2e4; color: #80602d; font-size: .65rem; font-weight: 700; }
.payment-badge.pago { background: #edf7ee; color: #26734f; }
.payment-value { display: grid; flex: none; gap: 2px; text-align: right; }
.payment-value strong, .expense-amount { font-size: .8rem; }
.payment-value small, .expense-info small { color: #806f71; font-size: .7rem; }
.product-rank { display: grid; place-items: center; flex: none; width: 27px; height: 27px; border-radius: 8px; background: #fbefed; color: #ae4c51; font-size: .72rem; font-weight: 800; }
.product-name { flex: 1; min-width: 0; }
.product-list li > strong { flex: none; color: #736467; font-size: .72rem; }
.report-empty { margin: 0; padding: 16px; border: 1px dashed #eadbd9; border-radius: 10px; color: #806f71; font-size: .8rem; text-align: center; }
.expense-form { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) auto; align-items: end; gap: 10px; margin-bottom: 16px; }
.expense-form label { min-width: 0; }
.expense-info { display: grid; flex: 1; min-width: 0; gap: 2px; }
.expense-amount { flex: none; }
.report-card > .error { margin: 0 24px 20px; }
@media (max-width: 900px) { .expense-form { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) {
  .report-metrics, .report-metrics-finance, .report-metrics-status { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .report-details-grid { grid-template-columns: 1fr; }
  .chart-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 480px) {
  .report-table-metrics { grid-template-columns: 1fr; }
  .report-table-metric { padding: 14px; }
  .report-toggle { padding: 16px; }
  .report-heading-icon { width: 38px; height: 38px; border-radius: 11px; }
  .report-heading-wrap { gap: 10px; }
  .report-heading > strong { font-size: .97rem; }
  .report-heading small { font-size: .72rem; }
  .report-eyebrow { font-size: .56rem; }
  .report-toggle-label { font-size: .72rem; }
  .report-content { padding: 0 16px 16px; }
  .report-toolbar { padding: 14px; }
  .report-toolbar-fields { display: grid; width: 100%; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .report-toolbar-fields .btn { grid-column: 1 / -1; width: 100%; }
  .report-metric { padding: 12px; }
  .report-metric strong { font-size: 1.08rem; }
  .report-detail-card { padding: 14px; }
  .expense-form { grid-template-columns: 1fr; }
  .expense-form .btn { width: 100%; }
}
</style>
