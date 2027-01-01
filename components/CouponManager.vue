<script setup lang="ts">
import { formatBrl } from '../utils/menu'
import type { Coupon } from '../utils/coupons'

const expanded = ref(false)
const loaded = ref(false)
const loading = ref(false)
const saving = ref(false)
const amount = ref('')
const error = ref('')
const notice = ref('')
const coupons = ref<Coupon[]>([])

function message(e: unknown, fallback: string) {
  const data = typeof e === 'object' && e && 'data' in e ? e.data : null
  return typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
    ? data.statusMessage : fallback
}

async function load() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const data = await $fetch<{ coupons: Coupon[] }>('/api/coupons')
    coupons.value = data.coupons
    loaded.value = true
  } catch (e: unknown) {
    error.value = message(e, 'Não foi possível carregar os cupons.')
  } finally {
    loading.value = false
  }
}

function toggle() {
  expanded.value = !expanded.value
  if (expanded.value && !loaded.value) void load()
}

async function create() {
  if (saving.value || loading.value) return
  const cents = Math.round(Number(amount.value.replace(',', '.')) * 100)
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount.value) || !Number.isSafeInteger(cents) || cents < 1 || cents > 100_000_000) {
    error.value = 'Informe um valor válido para o cupom.'
    return
  }
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const coupon = await $fetch<Coupon>('/api/coupons', { method: 'POST', body: { amount: cents } })
    coupons.value = [coupon, ...coupons.value].slice(0, 100)
    amount.value = ''
    notice.value = 'Cupom criado. Copie o código e envie ao cliente.'
  } catch (e: unknown) {
    error.value = message(e, 'Não foi possível criar o cupom.')
  } finally {
    saving.value = false
  }
}

async function copy(code: string) {
  try {
    await navigator.clipboard.writeText(code)
    notice.value = 'Código copiado.'
  } catch {
    error.value = 'Não foi possível copiar. Selecione e copie o código manualmente.'
  }
}
</script>

<template>
  <section class="card coupon-manager">
    <button type="button" class="coupon-toggle" :aria-expanded="expanded" aria-controls="coupon-manager-details" @click="toggle">
      <span><strong>Cupons de desconto</strong><small>Crie códigos para enviar aos clientes</small></span>
      <span>{{ expanded ? 'Recolher' : 'Expandir' }} <AppIcon name="chevron" /></span>
    </button>
    <div v-if="expanded" id="coupon-manager-details" class="coupon-content">
      <p>Crie cupons de valor fixo para uma utilização. O desconto vale para o total, inclusive entrega, e o cupom volta a ficar disponível se o pedido for cancelado.</p>
      <form class="coupon-form" @submit.prevent="create">
        <label>Desconto (R$) <input v-model.trim="amount" inputmode="decimal" placeholder="0,00" required></label>
        <button type="submit" class="btn small primary" :disabled="saving || loading">{{ saving ? 'Criando…' : 'Criar cupom' }}</button>
      </form>
      <p v-if="notice" class="notice" role="status">{{ notice }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button v-if="!loaded && !loading" type="button" class="btn small" @click="load">Tentar novamente</button>
      <p v-if="loading" role="status">Carregando cupons…</p>
      <p v-else-if="loaded && !coupons.length">Nenhum cupom criado.</p>
      <template v-else-if="loaded">
        <p>Últimos 100 cupons:</p>
        <ul class="coupon-list">
          <li v-for="coupon in coupons" :key="coupon.code">
            <div><strong>{{ coupon.code }}</strong><small>{{ formatBrl(coupon.amount) }} · {{ coupon.usedBy ? 'Utilizado' : 'Disponível' }}</small></div>
            <button type="button" class="btn small" :aria-label="`Copiar cupom ${coupon.code}`" @click="copy(coupon.code)">Copiar</button>
          </li>
        </ul>
      </template>
    </div>
  </section>
</template>

<style scoped>
.coupon-manager { padding: 0; }
.coupon-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 18px; border: 0; background: transparent; color: var(--fg); text-align: left; cursor: pointer; }
.coupon-toggle > span:first-child { display: grid; gap: 4px; }
.coupon-toggle small, .coupon-content p, .coupon-list small { color: #806f71; font-size: .78rem; }
.coupon-toggle > span:last-child { display: flex; align-items: center; gap: 4px; color: var(--brand); font-size: .78rem; font-weight: 700; }
.coupon-toggle .app-icon { width: 16px; height: 16px; }
.coupon-content { display: grid; justify-items: start; gap: 12px; padding: 0 18px 18px; }
.coupon-content p { margin: 0; line-height: 1.5; }
.coupon-form { display: flex; align-items: end; flex-wrap: wrap; gap: 10px; }
.coupon-form label { margin: 0; }
.coupon-list { display: grid; width: 100%; margin: 0; padding: 0; list-style: none; }
.coupon-list li { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid #f0e2e0; }
.coupon-list li div { display: grid; min-width: 0; gap: 4px; overflow-wrap: anywhere; }
.coupon-content .error { color: var(--danger); }
</style>
