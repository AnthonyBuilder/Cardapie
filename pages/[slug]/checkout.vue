<script setup lang="ts">
import type { CartItem, PublicRestaurant, Product } from '../../utils/menu'
import { cartItemPrice, cartTotal, formatBrl, normalizePhone, buildWhatsAppUrl } from '../../utils/menu'
import { orderTrackingPath, orderWhatsAppMessage, type OrderReceipt, type OrderRequest } from '../../utils/orders'
import { availablePaymentMethods, type ConfigurablePaymentMethod } from '../../utils/payments'

const route = useRoute()
const slug = String(route.params.slug)
const { data: restaurant } = await useFetch<PublicRestaurant>(`/api/public/${encodeURIComponent(slug)}`)
if (!restaurant.value) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado', fatal: true })

useHead({
  title: `Checkout — ${restaurant.value.name}`,
  meta: [{ name: 'robots', content: 'noindex' }],
})

const { items, clear, removeSubmitted } = useCart(slug)
const { rememberOrder } = useOrderHistory(slug)
const byId = computed(() => new Map(restaurant.value!.products.map((product) => [product.id, product])))
const lines = computed(() => {
  const result: { item: CartItem; product: Product }[] = []
  for (const item of items.value) {
    const product = byId.value.get(item.productId)
    if (product?.available) result.push({ item, product })
  }
  return result
})
const subtotal = computed(() => cartTotal(restaurant.value!, items.value))
const customer = reactive({
  name: '', phone: '', email: '', mode: 'retirada' as 'retirada' | 'entrega' | 'mesa',
  address: '', table: '', notes: '',
})
const paymentMethods = computed(() => availablePaymentMethods(restaurant.value!))
const paymentMethod = ref<ConfigurablePaymentMethod | ''>(paymentMethods.value[0] ?? '')
const error = ref('')
const historyWarning = ref('')
const sending = ref(false)
const receipt = ref<OrderReceipt | null>(null)
const pending = ref<OrderRequest | null>(null)
const checkoutNotice = ref('')
const pendingKey = `cardapio-pending:${slug}`
const receiptKey = `cardapio-receipt:${slug}`
const origin = ref('')
const trackingPath = computed(() => receipt.value ? orderTrackingPath(slug, receipt.value.id) : '')
const coupon = ref<{ code: string; amount: number } | null>(null)
const couponLoading = ref(false)
const beforeDiscount = computed(() => subtotal.value + (customer.mode === 'entrega' ? restaurant.value!.deliveryFee : 0))
const couponDiscount = computed(() => Math.min(coupon.value?.amount ?? 0, beforeDiscount.value))
const checkoutTotal = computed(() => beforeDiscount.value - couponDiscount.value)
watch(() => lines.value.length, (length) => {
  if (!length) { coupon.value = null; couponLoading.value = false }
})

onMounted(() => {
  origin.value = window.location.origin
  try {
    const savedCustomer = JSON.parse(localStorage.getItem('cardapio-customer') || '{}')
    if (typeof savedCustomer.name === 'string') customer.name = savedCustomer.name
    if (typeof savedCustomer.address === 'string') customer.address = savedCustomer.address
  } catch { /* ignora */ }
  try {
    const savedReceipt = sessionStorage.getItem(receiptKey)
    if (savedReceipt) {
      const saved = JSON.parse(savedReceipt) as OrderReceipt
      receipt.value = saved
      return
    }
    const savedPending = sessionStorage.getItem(pendingKey)
    if (savedPending) {
      const saved = JSON.parse(savedPending) as OrderRequest
      if (!saved || typeof saved.id !== 'string' || !Array.isArray(saved.items) || !saved.customer) throw new Error('Dados inválidos')
      pending.value = saved
    }
  } catch {
    checkoutNotice.value = 'Não foi possível recuperar uma tentativa anterior. Confirme com o restaurante antes de enviar novamente.'
  }
})

async function copyPix() {
  if (!receipt.value) return
  try {
    await navigator.clipboard.writeText(receipt.value.pixKey)
  } catch { /* permite selecionar manualmente */ }
}

function createOrderId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().replace(/-/g, '')
  const bytes = new Uint8Array(16)
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes)
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  return [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('')
}

async function submit() {
  if (sending.value || couponLoading.value) return
  error.value = ''
  if (lines.value.length === 0) return (error.value = 'Seu carrinho está vazio.')
  if (!customer.name.trim()) return (error.value = 'Informe seu nome.')
  if (!normalizePhone(customer.phone)) return (error.value = 'Telefone inválido. Use DDD + número.')
  if (customer.mode === 'entrega' && !customer.address.trim()) return (error.value = 'Informe o endereço de entrega.')
  if (customer.mode === 'mesa' && !customer.table.trim()) return (error.value = 'Informe o número da mesa.')
  if (restaurant.value!.minimumOrder > 0 && subtotal.value < restaurant.value!.minimumOrder) {
    return (error.value = `Pedido mínimo de ${formatBrl(restaurant.value!.minimumOrder)}.`)
  }
  const selectedPayment = checkoutTotal.value === 0 ? 'sem_pagamento' : paymentMethod.value
  if (!selectedPayment || (selectedPayment !== 'sem_pagamento' && !paymentMethods.value.includes(selectedPayment))) {
    return (error.value = 'Escolha uma forma de pagamento disponível.')
  }

  const request: OrderRequest = {
    id: createOrderId(),
    customer: { ...customer },
    items: lines.value.map(({ item, product }) => ({
      ...item, expectedPrice: product.price,
      expectedExtras: (product.extras || []).filter((extra) => item.extraIds?.includes(extra.id)).map(({ id, price }) => ({ id, price })),
    })),
    expectedTotal: checkoutTotal.value,
    paymentMethod: selectedPayment,
    ...(coupon.value ? { couponCode: coupon.value.code } : {}),
  }
  pending.value = request
  try { sessionStorage.setItem(pendingKey, JSON.stringify(request)) } catch {
    checkoutNotice.value = 'Este navegador não consegue guardar a tentativa. Não recarregue a página até confirmar o pedido.'
  }
  await retryPending()
}

async function retryPending() {
  if (!pending.value || sending.value) return
  const request = pending.value
  sending.value = true
  error.value = ''
  try {
    const result = await $fetch<OrderReceipt>(`/api/public/${encodeURIComponent(slug)}/orders`, {
      method: 'POST',
      body: request,
    })
    receipt.value = result
    pending.value = null
    if (!rememberOrder(result)) historyWarning.value = 'O pedido foi recebido, mas não foi possível salvá-lo no histórico deste navegador.'
    removeSubmitted(request.items)
    try {
      sessionStorage.setItem(receiptKey, JSON.stringify(result))
      sessionStorage.removeItem(pendingKey)
    } catch {
      checkoutNotice.value = 'Não foi possível guardar a confirmação neste navegador. Confirme com o restaurante antes de reenviar.'
    }
  } catch (e: unknown) {
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage
      : 'Não foi possível enviar o pedido.'
  } finally {
    sending.value = false
  }
}

function discardPending() {
  if (!confirm('O pedido pode já ter sido recebido. Confirme com o restaurante antes de criar outro. Deseja editar mesmo assim?')) return
  try { sessionStorage.removeItem(pendingKey) } catch {
    checkoutNotice.value = 'Não foi possível limpar a tentativa salva. Confirme com o restaurante antes de reenviar.'
  }
  pending.value = null
  coupon.value = null
  error.value = ''
}
</script>

<template>
  <main class="checkout-page" :style="{ '--brand': restaurant.color }">
    <header class="checkout-header">
      <NuxtLink :to="`/${slug}`" class="checkout-back"><AppIcon name="arrow-left" /> Voltar ao cardápio</NuxtLink>
      <strong>{{ restaurant.name }}</strong>
    </header>

    <section v-if="receipt" class="checkout-result">
      <span class="section-kicker">PEDIDO CONFIRMADO</span>
      <h1>Pedido #{{ receipt.id.slice(0, 8).toUpperCase() }}</h1>
      <p>Envio concluído para <strong>{{ receipt.restaurantName }}</strong>.</p>
      <p v-if="checkoutNotice" class="notice" role="status">{{ checkoutNotice }}</p>
      <p v-if="historyWarning" class="notice" role="status">{{ historyWarning }}</p>
      <NuxtLink class="btn block" :to="trackingPath">Acompanhar pedido</NuxtLink>

      <div v-if="receipt.paymentMethod === 'pix'" class="pix-box">
        <strong>Pagamento via Pix</strong>
        <p>Copie a chave e confirme o pagamento manualmente com o restaurante.</p>
        <label>Chave Pix <input :value="receipt.pixKey" readonly @focus="($event.target as HTMLInputElement).select()"></label>
        <button type="button" class="btn small" @click="copyPix">Copiar chave Pix</button>
      </div>

      <a v-if="receipt.whatsapp && origin" class="btn whatsapp block" :href="buildWhatsAppUrl(receipt.whatsapp, orderWhatsAppMessage(receipt, `${origin}${trackingPath}`))" target="_blank" rel="noopener">
        Enviar pedido pelo WhatsApp
      </a>
      <NuxtLink class="btn link block" :to="`/${slug}`">Concluir</NuxtLink>
    </section>
    <section v-else-if="pending" class="checkout-result">
      <h1>Confirme o envio do pedido</h1>
      <p>Se a conexão falhou, o pedido pode já ter sido recebido. Tente novamente para confirmar sem criar outro.</p>
      <p><strong>{{ pending.customer.name }}</strong> · {{ formatBrl(pending.expectedTotal) }}</p>
      <p v-if="checkoutNotice" class="notice" role="status">{{ checkoutNotice }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button type="button" class="btn primary block" :disabled="sending" @click="retryPending">{{ sending ? 'Enviando…' : 'Tentar novamente' }}</button>
      <button type="button" class="btn link block" :disabled="sending" @click="discardPending">Editar pedido</button>
    </section>

    <section v-else class="checkout-layout">
      <div class="checkout-main">
        <NuxtLink :to="`/${slug}`" class="checkout-back"><AppIcon name="arrow-left" /> Alterar pedido</NuxtLink>
        <h1>Checkout</h1>

        <div class="checkout-card">
          <h2>Dados do cliente</h2>
          <label>Seu nome <input v-model="customer.name" autocomplete="name" maxlength="60"></label>
          <label>Telefone com WhatsApp <input v-model="customer.phone" type="tel" autocomplete="tel" maxlength="25" placeholder="DDD + número"></label>
        </div>

        <div class="checkout-card">
          <h2>Entrega</h2>
          <div class="checkout-modes">
            <label><input v-model="customer.mode" type="radio" value="retirada"> Retirada</label>
            <label><input v-model="customer.mode" type="radio" value="entrega"> Entrega</label>
            <label><input v-model="customer.mode" type="radio" value="mesa"> Mesa</label>
          </div>
          <label v-if="customer.mode === 'entrega'">Endereço <input v-model="customer.address" autocomplete="street-address" maxlength="160"></label>
          <label v-if="customer.mode === 'mesa'">Número da mesa <input v-model="customer.table" maxlength="10"></label>
          <label>Observações <input v-model="customer.notes" maxlength="160" placeholder="Troco, alergias…"></label>
        </div>

        <div class="checkout-card">
          <PaymentMethodPicker v-model="paymentMethod" :methods="paymentMethods" :total="checkoutTotal" />
        </div>
        <div class="checkout-card">
          <CouponInput v-model:coupon="coupon" :slug="slug" :disabled="sending" @busy="couponLoading = $event" />
        </div>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </div>

      <aside class="checkout-summary">
        <h2>Resumo do pedido</h2>
        <div v-for="line in lines" :key="line.item.productId" class="checkout-line">
          <div><strong>{{ line.item.qty }}× {{ line.product.name }}</strong><small v-for="extra in (line.product.extras || []).filter((item) => line.item.extraIds?.includes(item.id))" :key="extra.id">+ {{ extra.name }} ({{ formatBrl(extra.price) }} por unidade)</small><small v-if="line.item.note">{{ line.item.note }}</small></div>
          <strong>{{ formatBrl(cartItemPrice(line.product, line.item) * line.item.qty) }}</strong>
        </div>
        <p v-if="lines.some((line) => (line.item.extraIds || []).some((id) => !(line.product.extras || []).some((extra) => extra.id === id)))" class="notice">
          Alguns adicionais não estão mais disponíveis. Volte ao cardápio para removê-los do carrinho.
        </p>
        <div v-if="customer.mode === 'entrega'" class="checkout-total"><span>Entrega</span><strong>{{ formatBrl(restaurant.deliveryFee) }}</strong></div>
        <div v-if="coupon" class="checkout-total"><span>Desconto do cupom</span><strong>-{{ formatBrl(couponDiscount) }}</strong></div>
        <div class="checkout-total"><span>Total</span><strong>{{ formatBrl(checkoutTotal) }}</strong></div>
        <p class="checkout-legal">Consulte os <NuxtLink to="/termos" target="_blank" rel="noopener">Termos de Uso</NuxtLink> e a <NuxtLink to="/privacidade" target="_blank" rel="noopener">Política de Privacidade</NuxtLink>.</p>
        <button class="btn primary block" :disabled="sending || couponLoading" @click="submit">{{ sending ? 'Gerando pagamento…' : 'Enviar pedido' }}</button>
      </aside>
    </section>
  </main>
</template>
