<script setup lang="ts">
import type { CartItem, PublicRestaurant, Product } from '../../utils/menu'
import { cartTotal, formatBrl, normalizePhone, buildWhatsAppUrl } from '../../utils/menu'
import { orderWhatsAppMessage, type OrderReceipt, type OrderRequest, type PaymentMethod } from '../../utils/orders'

const route = useRoute()
const slug = String(route.params.slug)
const { data: restaurant } = await useFetch<PublicRestaurant>(`/api/public/${encodeURIComponent(slug)}`)
if (!restaurant.value) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado', fatal: true })

useHead({
  title: `Checkout — ${restaurant.value.name}`,
  meta: [{ name: 'robots', content: 'noindex' }],
})

const { items, clear, removeSubmitted } = useCart(slug)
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
const paymentMethod = ref<PaymentMethod>('combinar')
const error = ref('')
const sending = ref(false)
const receipt = ref<OrderReceipt | null>(null)
const pendingKey = `cardapio-pending:${slug}`
const receiptKey = `cardapio-receipt:${slug}`
const checkoutTotal = computed(() =>
  subtotal.value + (customer.mode === 'entrega' ? restaurant.value!.deliveryFee : 0),
)

let paymentPoll: ReturnType<typeof setInterval> | null = null

function stopPaymentPolling() {
  if (paymentPoll) clearInterval(paymentPoll)
  paymentPoll = null
}

async function pollPaymentStatus() {
  if (!receipt.value?.mercadoPagoPaymentId) return
  try {
    const updated = await $fetch<OrderReceipt>(
      `/api/public/${encodeURIComponent(slug)}/orders/${receipt.value.id}/payment`,
    )
    receipt.value = updated
    try { sessionStorage.setItem(receiptKey, JSON.stringify(updated)) } catch { /* ignora */ }
  } catch { /* tenta novamente */ }
}

watch(receipt, (value) => {
  stopPaymentPolling()
  if (value?.paymentMethod === 'pix' && value.paymentStatus !== 'pago') {
    void pollPaymentStatus()
    paymentPoll = setInterval(() => { void pollPaymentStatus() }, 5000)
  }
})

onMounted(() => {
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
    }
  } catch { /* ignora */ }
})

onBeforeUnmount(stopPaymentPolling)

async function copyPix() {
  if (!receipt.value) return
  try {
    await navigator.clipboard.writeText(receipt.value.pixQrCode || receipt.value.pixKey)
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
  if (sending.value) return
  error.value = ''
  if (lines.value.length === 0) return (error.value = 'Seu carrinho está vazio.')
  if (!customer.name.trim()) return (error.value = 'Informe seu nome.')
  if (!normalizePhone(customer.phone)) return (error.value = 'Telefone inválido. Use DDD + número.')
  if (customer.mode === 'entrega' && !customer.address.trim()) return (error.value = 'Informe o endereço de entrega.')
  if (customer.mode === 'mesa' && !customer.table.trim()) return (error.value = 'Informe o número da mesa.')
  if (paymentMethod.value === 'pix' && (!customer.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email))) {
    return (error.value = 'Informe um e-mail válido para gerar o Pix.')
  }
  if (restaurant.value!.minimumOrder > 0 && subtotal.value < restaurant.value!.minimumOrder) {
    return (error.value = `Pedido mínimo de ${formatBrl(restaurant.value!.minimumOrder)}.`)
  }

  const request: OrderRequest = {
    id: createOrderId(),
    customer: { ...customer },
    items: lines.value.map(({ item, product }) => ({ ...item, expectedPrice: product.price })),
    expectedTotal: checkoutTotal.value,
    paymentMethod: paymentMethod.value,
  }
  try { sessionStorage.setItem(pendingKey, JSON.stringify(request)) } catch { /* continua */ }

  sending.value = true
  try {
    const result = await $fetch<OrderReceipt>(`/api/public/${encodeURIComponent(slug)}/orders`, {
      method: 'POST',
      body: request,
    })
    receipt.value = result
    removeSubmitted(request.items)
    sessionStorage.removeItem(pendingKey)
    try { sessionStorage.setItem(receiptKey, JSON.stringify(result)) } catch { /* continua */ }
  } catch (e: unknown) {
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage
      : 'Não foi possível enviar o pedido.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <main class="checkout-page" :style="{ '--brand': restaurant.color }">
    <header class="checkout-header">
      <NuxtLink :to="`/${slug}`" class="checkout-back">← Voltar ao cardápio</NuxtLink>
      <strong>{{ restaurant.name }}</strong>
    </header>

    <section v-if="receipt" class="checkout-result">
      <span class="section-kicker">PEDIDO CONFIRMADO</span>
      <h1>Pedido #{{ receipt.id.slice(0, 8).toUpperCase() }}</h1>
      <p>Envio concluído para <strong>{{ receipt.restaurantName }}</strong>.</p>

      <div v-if="receipt.paymentMethod === 'pix'" class="pix-box">
        <strong>Pagamento via Pix</strong>
        <template v-if="receipt.pixQrCode">
          <p>Escaneie o QR Code ou copie o código para pagar no seu banco.</p>
          <img v-if="receipt.pixQrCodeBase64" :src="`data:image/png;base64,${receipt.pixQrCodeBase64}`" alt="QR Code Pix" class="pix-qr">
          <label>Código Pix <input :value="receipt.pixQrCode" readonly @focus="($event.target as HTMLInputElement).select()"></label>
          <button type="button" class="btn small" @click="copyPix">Copiar código Pix</button>
          <p class="pix-payment-status" :class="{ approved: receipt.paymentStatus === 'pago' }" role="status">
            {{ receipt.paymentStatus === 'pago' ? 'Pagamento confirmado pelo Mercado Pago.' : 'Aguardando confirmação do pagamento…' }}
          </p>
        </template>
        <template v-else>
          <p>Copie a chave e confirme o pagamento manualmente com o restaurante.</p>
          <label>Chave Pix <input :value="receipt.pixKey" readonly @focus="($event.target as HTMLInputElement).select()"></label>
          <button type="button" class="btn small" @click="copyPix">Copiar chave Pix</button>
        </template>
      </div>

      <a v-if="receipt.whatsapp" class="btn whatsapp block" :href="buildWhatsAppUrl(receipt.whatsapp, orderWhatsAppMessage(receipt))" target="_blank" rel="noopener">
        Enviar pedido pelo WhatsApp
      </a>
      <NuxtLink class="btn link block" :to="`/${slug}`">Concluir</NuxtLink>
    </section>

    <section v-else class="checkout-layout">
      <div class="checkout-main">
        <NuxtLink :to="`/${slug}`" class="checkout-back">← Alterar pedido</NuxtLink>
        <h1>Checkout</h1>

        <div class="checkout-card">
          <h2>Dados do cliente</h2>
          <label>Seu nome <input v-model="customer.name" autocomplete="name" maxlength="60"></label>
          <label>Telefone com WhatsApp <input v-model="customer.phone" type="tel" autocomplete="tel" maxlength="25" placeholder="DDD + número"></label>
          <label v-if="paymentMethod === 'pix'">E-mail para o Pix <input v-model="customer.email" type="email" autocomplete="email" maxlength="120" placeholder="voce@exemplo.com"></label>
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

        <fieldset class="payment-methods checkout-card">
          <legend>Forma de pagamento</legend>
          <label><input v-model="paymentMethod" type="radio" value="combinar"> Pagar no local / combinar com o restaurante</label>
          <label v-if="restaurant.pixAutomatic || restaurant.pixKey">
            <input v-model="paymentMethod" type="radio" value="pix">
            {{ restaurant.pixAutomatic ? 'Pix com Mercado Pago' : 'Pix com confirmação manual' }}
          </label>
        </fieldset>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </div>

      <aside class="checkout-summary">
        <h2>Resumo do pedido</h2>
        <div v-for="line in lines" :key="line.item.productId" class="checkout-line">
          <div><strong>{{ line.item.qty }}× {{ line.product.name }}</strong><small v-if="line.item.note">{{ line.item.note }}</small></div>
          <strong>{{ formatBrl(line.product.price * line.item.qty) }}</strong>
        </div>
        <div v-if="customer.mode === 'entrega'" class="checkout-total"><span>Entrega</span><strong>{{ formatBrl(restaurant.deliveryFee) }}</strong></div>
        <div class="checkout-total"><span>Total</span><strong>{{ formatBrl(checkoutTotal) }}</strong></div>
        <button class="btn primary block" :disabled="sending" @click="submit">{{ sending ? 'Gerando pagamento…' : 'Enviar pedido' }}</button>
      </aside>
    </section>
  </main>
</template>
