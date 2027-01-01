<script setup lang="ts">
import { formatBrl, type Restaurant } from '../../utils/menu'
import { PRO_PRICE_CENTS } from '../../utils/plans'

useHead({ title: 'Checkout Pro — Cardápie', meta: [{ name: 'robots', content: 'noindex' }] })

const restaurant = ref<Restaurant | null>(null)
const payment = ref<{ paymentId: string; status: string; qrCode: string; qrCodeBase64: string; amountCents?: number | null } | null>(null)
const error = ref('')
const loading = ref(true)
const creating = ref(false)
const copied = ref(false)
const paymentStorageKey = 'cardapio-plan-pix'
const paymentPriceCents = ref<number | null>(null)
let poll: ReturnType<typeof setInterval> | null = null

async function loadRestaurant() {
  try {
    restaurant.value = await $fetch<Restaurant>('/api/restaurant')
  } catch (e: any) {
    if ((e?.statusCode ?? e?.response?.status) === 401) {
      await navigateTo('/entrar')
      return
    }
    error.value = e?.data?.statusMessage || 'Não foi possível carregar o plano.'
  }
}

async function refreshStatus() {
  if (!payment.value) return
  try {
    const status = await $fetch<{ plan: 'free' | 'pro'; paymentStatus: string; amountCents: number | null }>('/api/billing/status', {
      query: { paymentId: payment.value.paymentId },
    })
    if (restaurant.value) restaurant.value.plan = status.plan
    payment.value.status = status.paymentStatus || payment.value.status
    paymentPriceCents.value = status.amountCents ?? null
    if (status.plan === 'pro') {
      try { sessionStorage.removeItem(paymentStorageKey) } catch { /* continua */ }
      stopPolling()
    }
  } catch { /* mantém a última situação visível */ }
}

function stopPolling() {
  if (poll) clearInterval(poll)
  poll = null
}

async function createPix() {
  creating.value = true
  error.value = ''
  try {
    payment.value = await $fetch('/api/billing/pix', { method: 'POST' })
    paymentPriceCents.value = payment.value?.amountCents ?? null
    try { sessionStorage.setItem(paymentStorageKey, JSON.stringify(payment.value)) } catch { /* continua */ }
    await refreshStatus()
    stopPolling()
    poll = setInterval(() => {
      void refreshStatus()
      if (restaurant.value?.plan === 'pro') stopPolling()
    }, 5000)
  } catch (e: any) {
    error.value = e?.data?.statusMessage || e?.statusMessage || 'Não foi possível gerar o Pix.'
  } finally {
    creating.value = false
  }
}

async function copyCode() {
  if (!payment.value) return
  try {
    await navigator.clipboard.writeText(payment.value.qrCode)
    copied.value = true
    setTimeout(() => { copied.value = false }, 1800)
  } catch {
    error.value = 'Não foi possível copiar. Selecione o código Pix manualmente.'
  }
}

onMounted(async () => {
  await loadRestaurant()
  loading.value = false
  if (restaurant.value?.plan === 'free') {
    try {
      const saved = sessionStorage.getItem(paymentStorageKey)
      if (saved) {
        const savedPayment = JSON.parse(saved)
        payment.value = savedPayment
        paymentPriceCents.value = savedPayment.amountCents ?? null
      }
    } catch { /* gera uma nova cobrança */ }
    if (payment.value) {
      await refreshStatus()
      stopPolling()
      if (restaurant.value.plan === 'free') {
        poll = setInterval(() => {
          void refreshStatus()
          if (restaurant.value?.plan === 'pro') stopPolling()
        }, 5000)
      }
    } else {
      await createPix()
    }
  } else {
    stopPolling()
  }
  window.addEventListener('focus', refreshStatus)
})

onBeforeUnmount(() => {
  stopPolling()
  window.removeEventListener('focus', refreshStatus)
})
</script>

<template>
  <main class="plan-checkout-page">
    <header class="plan-checkout-topbar">
      <NuxtLink to="/painel" class="brand">
        <span class="brand-mark" aria-hidden="true">c<span>.</span></span>
        <span>cardápie<span class="brand-dot">.</span></span>
      </NuxtLink>
      <NuxtLink to="/painel" class="checkout-back"><AppIcon name="arrow-left" /> Voltar ao painel</NuxtLink>
    </header>

    <section v-if="loading" class="plan-checkout-loading">
      <p>Preparando seu checkout…</p>
    </section>

    <section v-else-if="restaurant?.plan === 'pro'" class="plan-success">
      <span class="success-icon" aria-hidden="true"><AppIcon name="check" /></span>
      <span class="section-kicker">PLANO ATIVO</span>
      <h1>Seu plano Pro está pronto.</h1>
      <p>Agora você pode cadastrar até <strong>40 produtos</strong>.</p>
      <NuxtLink to="/painel" class="btn primary block">Voltar ao painel</NuxtLink>
    </section>

    <section v-else class="plan-checkout-layout">
      <div class="plan-checkout-main">
        <span class="section-kicker">CHECKOUT SEGURO</span>
        <h1>Assine o plano Pro.</h1>
        <p class="plan-checkout-subtitle">Pague com Pix pelo Mercado Pago e libere mais produtos imediatamente após a confirmação.</p>

        <div class="plan-choice">
          <div class="plan-choice-icon" aria-hidden="true">
            <AppIcon name="sparkle" />
          </div>
          <div>
            <span>Plano escolhido</span>
            <h2>Cardápie Pro</h2>
          </div>
          <strong v-if="!payment || paymentPriceCents !== null">{{ formatBrl(paymentPriceCents ?? PRO_PRICE_CENTS) }}<small>/mês</small></strong>
          <strong v-else>Confira o valor no Pix</strong>
        </div>

        <ul class="plan-benefits">
          <li><AppIcon name="check" /> Até 40 produtos no cardápio</li>
          <li><AppIcon name="check" /> Cadastro por código de barras</li>
          <li><AppIcon name="check" /> Painel completo de pedidos</li>
          <li><AppIcon name="check" /> Alertas sonoros, adicionais e relatório de vendas</li>
          <li><AppIcon name="check" /> Link e QR Code próprios</li>
        </ul>

        <fieldset class="plan-payment-method">
          <legend>Forma de pagamento</legend>
          <label>
            <input type="radio" checked>
            <span class="pix-mark">PIX</span>
            <span><strong>Pix instantâneo</strong><small>Pagamento aprovado pelo Mercado Pago</small></span>
          </label>
        </fieldset>
      </div>

      <aside class="plan-pix-card">
        <template v-if="payment">
          <span class="section-kicker">PAGAMENTO PIX</span>
          <h2>Escaneie o QR Code</h2>

          <div v-if="payment.qrCodeBase64" class="plan-pix-qr">
            <img :src="`data:image/png;base64,${payment.qrCodeBase64}`" alt="QR Code Pix do plano Pro">
          </div>

          <label>Código Pix
            <textarea :value="payment.qrCode" readonly rows="4" @focus="($event.target as HTMLTextAreaElement).select()" />
          </label>
          <button class="btn primary block" @click="copyCode">{{ copied ? 'Código copiado ✓' : 'Copiar código Pix' }}</button>

          <div class="plan-payment-status" :class="{ approved: payment.status === 'approved' }" role="status">
            <span class="status-pulse" />
            {{ payment.status === 'approved' ? 'Pagamento aprovado' :
               payment.status === 'rejected' || payment.status === 'cancelled' ? 'Pagamento não aprovado' :
               'Aguardando pagamento…' }}
          </div>
          <button class="btn block" :disabled="creating" @click="refreshStatus">
            Atualizar status do pagamento
          </button>
          <button v-if="payment.status === 'rejected' || payment.status === 'cancelled'" class="btn block" :disabled="creating" @click="createPix">
            Gerar novo Pix
          </button>
        </template>

        <template v-else>
          <span class="section-kicker">PAGAMENTO PIX</span>
          <h2>Gerando cobrança…</h2>
          <button class="btn primary block" :disabled="creating" @click="createPix">
            {{ creating ? 'Gerando Pix…' : 'Gerar Pix novamente' }}
          </button>
        </template>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </aside>
    </section>
  </main>
</template>
