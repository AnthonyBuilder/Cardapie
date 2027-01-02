<script setup lang="ts">
import { formatBrl } from '../utils/menu'
import { couponWhatsAppUrl, type Coupon } from '../utils/coupons'

const expanded = ref(true)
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
onMounted(() => { void load() })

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
    notice.value = 'Cupom criado. Copie o código ou compartilhe pelo WhatsApp.'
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
      <span class="coupon-heading">
        <span class="coupon-icon"><AppIcon name="ticket" /></span>
        <span><strong>Cupons de desconto</strong><small>Crie códigos para enviar aos clientes na próxima compra.</small></span>
      </span>
      <span class="coupon-action">{{ expanded ? 'Recolher' : 'Gerenciar cupons' }} <AppIcon name="chevron" :class="{ expanded }" /></span>
    </button>
    <div v-if="expanded" id="coupon-manager-details" class="coupon-content">
      <p>Crie cupons de valor fixo para uma utilização. O desconto vale para o total, inclusive entrega, e o cupom volta a ficar disponível se o pedido for cancelado.</p>
      <p>Os cupons são salvos assim que são criados.</p>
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
            <div class="coupon-info"><strong>{{ coupon.code }}</strong><small>{{ formatBrl(coupon.amount) }} · {{ coupon.usedBy ? 'Utilizado' : 'Disponível' }}</small></div>
            <div class="coupon-actions">
              <button type="button" class="btn small" :aria-label="`Copiar cupom ${coupon.code}`" @click="copy(coupon.code)">Copiar</button>
              <a v-if="!coupon.usedBy" class="btn small whatsapp" :href="couponWhatsAppUrl(coupon)" target="_blank" rel="noopener noreferrer" :aria-label="`Compartilhar cupom ${coupon.code} no WhatsApp (abre em nova aba)`"><AppIcon name="message" /> WhatsApp</a>
            </div>
          </li>
        </ul>
      </template>
    </div>
  </section>
</template>

<style scoped>
.coupon-manager { padding: 0; border-color: #e8c6c3; background: linear-gradient(120deg, #fff4f1, #fff); }
.coupon-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 18px; border: 0; background: transparent; color: var(--fg); text-align: left; cursor: pointer; }
.coupon-toggle:focus-visible { outline: 3px solid var(--brand); outline-offset: -3px; border-radius: 12px; }
.coupon-heading { display: flex; align-items: center; gap: 14px; min-width: 0; }
.coupon-heading > span:last-child { display: grid; gap: 4px; }
.coupon-icon { display: grid; place-items: center; flex: none; width: 46px; height: 46px; border-radius: 13px; background: #f5dedb; color: #ad3e49; }
.coupon-icon .app-icon { width: 23px; height: 23px; }
.coupon-heading strong { color: #79333d; font-size: .95rem; }
.coupon-toggle small, .coupon-content p, .coupon-list small { color: #806f71; font-size: .78rem; }
.coupon-action { display: flex; align-items: center; gap: 4px; flex: none; color: var(--brand); font-size: .78rem; font-weight: 700; }
.coupon-action .app-icon { width: 16px; height: 16px; transition: transform .2s ease; }
.coupon-action .app-icon.expanded { transform: rotate(180deg); }
.coupon-content { display: grid; justify-items: start; gap: 12px; padding: 0 18px 18px; }
.coupon-content p { margin: 0; line-height: 1.5; }
.coupon-form { display: flex; align-items: end; flex-wrap: wrap; gap: 10px; }
.coupon-form label { margin: 0; }
.coupon-list { display: grid; width: 100%; margin: 0; padding: 0; list-style: none; }
.coupon-list li { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; padding: 10px 0; border-top: 1px solid #f0e2e0; }
.coupon-info { display: grid; min-width: 0; gap: 4px; overflow-wrap: anywhere; }
.coupon-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.coupon-content .error { color: var(--danger); }
@media (max-width: 600px) {
  .coupon-toggle { align-items: flex-start; flex-direction: column; }
  .coupon-action { margin-left: 60px; }
}
</style>
