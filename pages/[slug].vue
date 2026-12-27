<script setup lang="ts">
import type { CartItem, Product } from '../utils/menu'
import { orderWhatsAppMessage, type OrderReceipt, type OrderRequest, type PaymentMethod } from '../utils/orders'

const route = useRoute()
const slug = String(route.params.slug)

const { data: r } = await useFetch(`/api/public/${slug}`)
if (!r.value) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado', fatal: true })

useHead({
  title: `${r.value.name} — Cardápio`,
  meta: [
    { name: 'description', content: r.value.description || `Cardápio digital de ${r.value.name}` },
    { name: 'theme-color', content: r.value.color },
  ],
})

const { items, qtyOf, add, dec, clear, removeSubmitted } = useCart(slug)

// ---------- lista ----------
const query = ref('')
const matches = (p: Product) => {
  const q = query.value.trim().toLowerCase()
  return !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
}
const sections = computed(() =>
  r.value!.categories
    .map((c) => ({ ...c, products: r.value!.products.filter((p) => p.categoryId === c.id && matches(p)) }))
    .filter((s) => s.products.length > 0),
)
const scrollTo = (id: string) => document.getElementById(`cat-${id}`)?.scrollIntoView({
  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  block: 'start',
})

// ---------- carrinho ----------
const byId = computed(() => new Map(r.value!.products.map((p) => [p.id, p])))
const lines = computed(() => {
  const out: { item: CartItem; product: Product }[] = []
  for (const item of items.value) {
    const product = byId.value.get(item.productId)
    if (product && product.available) out.push({ item, product })
  }
  return out
})
const count = computed(() => lines.value.reduce((s, l) => s + l.item.qty, 0))
const total = computed(() => cartTotal(r.value!, items.value))
const checkoutTotal = computed(() =>
  total.value + (customer.mode === 'entrega' ? r.value!.deliveryFee : 0),
)

const sheet = ref(false)
const customer = reactive({ name: '', phone: '', email: '', mode: 'retirada' as 'retirada' | 'entrega' | 'mesa', address: '', table: '', notes: '' })
const formError = ref('')
const paymentMethod = ref<PaymentMethod>('combinar')
const pending = ref<OrderRequest | null>(null)
const receipt = ref<OrderReceipt | null>(null)
const sending = ref(false)
const checkoutNotice = ref('')
const pendingKey = `cardapio-pending:${slug}`
const receiptKey = `cardapio-receipt:${slug}`
let paymentPoll: ReturnType<typeof setInterval> | null = null

async function pollPaymentStatus() {
  if (!receipt.value?.mercadoPagoPaymentId) return
  try {
    const updated = await $fetch<OrderReceipt>(
      `/api/public/${encodeURIComponent(slug)}/orders/${receipt.value.id}/payment`,
    )
    receipt.value = updated
    try { sessionStorage.setItem(receiptKey, JSON.stringify(updated)) } catch { /* ignora */ }
  } catch {
    // Mantém o QR exibido e tenta novamente no próximo intervalo.
  }
}

function stopPaymentPolling() {
  if (paymentPoll) clearInterval(paymentPoll)
  paymentPoll = null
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
    const saved = JSON.parse(localStorage.getItem('cardapio-customer') || '{}')
    if (typeof saved.name === 'string') customer.name = saved.name
    if (typeof saved.address === 'string') customer.address = saved.address
  } catch { /* ignora */ }
  try {
    const savedReceipt = sessionStorage.getItem(receiptKey)
    if (savedReceipt) {
      const saved = JSON.parse(savedReceipt) as OrderReceipt
      if (!saved || typeof saved.id !== 'string' || typeof saved.total !== 'number' || !Array.isArray(saved.items)) throw new Error('Dados inválidos')
      receipt.value = saved
      sheet.value = true
      sessionStorage.removeItem(pendingKey)
      return
    }
    const raw = sessionStorage.getItem(pendingKey)
    if (raw) {
      const saved = JSON.parse(raw) as OrderRequest
      if (!saved || typeof saved.id !== 'string' || !Array.isArray(saved.items) || !saved.customer) throw new Error('Dados inválidos')
      pending.value = saved
      sheet.value = true
    }
  } catch {
    checkoutNotice.value = 'Não foi possível recuperar uma tentativa anterior neste navegador. Confirme com o restaurante antes de enviar novamente.'
  }
})

async function retryOrder() {
  if (!pending.value || sending.value) return
  const attempt = pending.value
  sending.value = true
  formError.value = ''
  try {
    const result = await $fetch<OrderReceipt>(`/api/public/${encodeURIComponent(slug)}/orders`, { method: 'POST', body: attempt })
    receipt.value = result
    pending.value = null
    removeSubmitted(attempt.items)
    try {
      sessionStorage.setItem(receiptKey, JSON.stringify(result))
      sessionStorage.removeItem(pendingKey)
    } catch {
      checkoutNotice.value = 'Não foi possível guardar a confirmação neste navegador. Anote os dados antes de recarregar e confirme com o restaurante antes de reenviar.'
    }
  } catch (e: unknown) {
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    formError.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage
      : 'Não foi possível confirmar o envio. Tente novamente antes de criar outro pedido.'
  } finally {
    sending.value = false
  }
}

function send() {
  formError.value = ''
  if (!customer.name.trim()) return (formError.value = 'Informe seu nome.')
  if (!customer.phone.trim()) return (formError.value = 'Informe seu telefone para contato.')
  if (!normalizePhone(customer.phone)) return (formError.value = 'Telefone inválido. Use DDD + número.')
  if (paymentMethod.value === 'pix' && (!customer.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email))) {
    return (formError.value = 'Informe um e-mail válido para gerar o Pix.')
  }
  if (customer.mode === 'entrega' && !customer.address.trim()) return (formError.value = 'Informe o endereço de entrega.')
  if (customer.mode === 'mesa' && !customer.table.trim()) return (formError.value = 'Informe o número da mesa.')
  if (r.value!.minimumOrder > 0 && total.value < r.value!.minimumOrder) {
    return (formError.value = `Pedido mínimo de ${formatBrl(r.value!.minimumOrder)}.`)
  }
  if (lines.value.length > 100) return (formError.value = 'O pedido permite até 100 itens diferentes.')
  if (paymentMethod.value === 'pix' && checkoutTotal.value <= 0) return (formError.value = 'O valor do Pix deve ser maior que zero.')
  try { localStorage.setItem('cardapio-customer', JSON.stringify({ name: customer.name, address: customer.address })) } catch { /* ignora */ }
  pending.value = {
    id: createOrderId(),
    customer: { ...customer },
    items: lines.value.map(({ item, product }) => ({ ...item, expectedPrice: product.price })),
    expectedTotal: checkoutTotal.value,
    paymentMethod: paymentMethod.value,
  }
  try { sessionStorage.setItem(pendingKey, JSON.stringify(pending.value)) } catch {
    checkoutNotice.value = 'Este navegador não consegue guardar a tentativa. Não recarregue a página até confirmar o pedido.'
  }
  void retryOrder()
}

function discardPending() {
  if (!confirm('O pedido pode já ter sido recebido. Confirme com o restaurante antes de criar outro. Deseja editar mesmo assim?')) return
  try { sessionStorage.removeItem(pendingKey) } catch {
    checkoutNotice.value = 'Não foi possível limpar a tentativa salva. Confirme com o restaurante antes de reenviar.'
  }
  pending.value = null
  formError.value = ''
}

async function copyPix() {
  if (!receipt.value) return
  try {
    await navigator.clipboard.writeText(receipt.value.pixQrCode || receipt.value.pixKey)
    checkoutNotice.value = receipt.value.pixQrCode ? 'Código Pix copiado.' : 'Chave Pix copiada.'
  } catch {
    checkoutNotice.value = 'Não foi possível copiar. Selecione a chave e copie manualmente.'
  }
}

function closeReceipt() {
  try { sessionStorage.removeItem(receiptKey) } catch {
    checkoutNotice.value = 'Não foi possível limpar a confirmação salva neste navegador.'
    return
  }
  receipt.value = null
  sheet.value = false
}

function openCheckout() {
  void navigateTo(`/${slug}/checkout`)
}

function createOrderId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().replace(/-/g, '')
  const bytes = new Uint8Array(16)
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes)
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  return [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('')
}

onBeforeUnmount(stopPaymentPolling)
</script>

<template>
  <div v-if="r" class="menu-page menu-refresh" :style="{ '--brand': r.color }">
    <header>
      <div class="menu-topline">
        <NuxtLink class="menu-top-brand" to="/"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardapie<span class="brand-dot">.</span></span></NuxtLink>
        <span class="menu-top-caption">O CARDÁPIO DIGITAL DE {{ r.name }}</span>
        <button v-if="count > 0" class="menu-top-order" @click="sheet = true"><AppIcon name="menu" /> Meu pedido <span>{{ count }}</span></button>
      </div>
      <div class="menu-welcome">
        <div class="menu-welcome-copy">
          <div class="menu-welcome-meta"><span class="menu-welcome-kicker">BEM-VINDO AO NOSSO CARDÁPIO</span><span class="menu-open-status" :class="{ closed: !r.open }"><span />{{ r.open ? 'Aberto agora' : 'Fechado no momento' }}</span></div>
          <h1>{{ r.name }}<span>.</span></h1>
          <p>{{ r.description || 'Escolha seus favoritos e monte seu pedido do seu jeito.' }}</p>
          <div v-if="r.hours || r.address" class="menu-welcome-details">
            <span v-if="r.hours"><AppIcon name="clock" /> {{ r.hours }}</span>
            <span v-if="r.address"><AppIcon name="pin" /> {{ r.address }}</span>
          </div>
        </div>
        <div class="menu-welcome-art" aria-hidden="true">
          <span class="menu-art-circle circle-one" /><span class="menu-art-circle circle-two" />
          <div class="menu-art-logo">
            <img v-if="r.logo" :src="r.logo" alt="">
            <span v-else>{{ r.name.charAt(0).toUpperCase() }}</span>
          </div>
          <span class="menu-art-sparkle"><AppIcon name="sparkle" /></span>
        </div>
      </div>
    </header>

    <main class="menu-body">
      <div class="menu-intro">
        <div><span class="menu-section-kicker">ESCOLHA SEUS FAVORITOS</span><h2>O que vai pedir hoje<span>.</span></h2><p>Explore nosso cardápio e encontre algo para você.</p></div>
        <div class="search-wrap"><AppIcon name="search" /><input v-model="query" class="search" type="search" placeholder="Buscar no cardápio…" aria-label="Buscar no cardápio"></div>
      </div>
      <nav v-if="!query && r.categories.length > 1" class="menu-categories" aria-label="Categorias do cardápio">
        <span>EXPLORAR</span>
        <button v-for="s in sections" :key="s.id" class="chip" @click="scrollTo(s.id)">{{ s.name }}</button>
      </nav>
      <p v-if="!r.open" class="notice">Estamos fechados agora. Você pode montar o pedido e enviá-lo, e respondemos quando abrirmos.</p>
      <p v-if="r.products.length === 0" class="menu-empty">O cardápio ainda está sendo montado.</p>
      <p v-else-if="sections.length === 0" class="menu-empty">Nenhum item encontrado para “{{ query }}”.</p>

      <section v-for="s in sections" :id="`cat-${s.id}`" :key="s.id" class="category">
        <div class="category-heading"><div><span class="menu-section-kicker">PARA EXPLORAR</span><h2>{{ s.name }}</h2></div><span>{{ s.products.length }} {{ s.products.length === 1 ? 'item' : 'itens' }}</span></div>
        <div class="menu-items">
          <article v-for="p in s.products" :key="p.id" class="product" :class="{ out: !p.available }">
            <NuxtLink class="menu-product-image" :to="`/produto/${r.slug}/${p.id}`" :aria-label="`Ver detalhes de ${p.name}`">
              <img v-if="p.image" :src="p.image" alt="" loading="lazy">
              <span v-else class="menu-product-placeholder"><AppIcon name="image" /></span>
            </NuxtLink>
            <div class="text">
              <div><h3><NuxtLink class="product-title-link" :to="`/produto/${r.slug}/${p.id}`">{{ p.name }}</NuxtLink></h3>
                <p v-if="p.description" class="desc">{{ p.description }}</p>
                <NuxtLink class="product-more" :to="`/produto/${r.slug}/${p.id}`">Ver detalhes <span aria-hidden="true">↗</span></NuxtLink>
              </div>
              <div class="row">
                <strong class="price">{{ formatBrl(p.price) }}</strong>
                <span v-if="!p.available" class="badge off">Indisponível</span>
                <template v-else>
                  <button v-if="qtyOf(p.id) === 0" class="btn small primary" @click="add(p.id)"><AppIcon name="plus" /> Adicionar</button>
                  <div v-else class="stepper">
                    <button :aria-label="`Diminuir quantidade de ${p.name}`" @click="dec(p.id)">−</button>
                    <span>{{ qtyOf(p.id) }}</span>
                    <button :aria-label="`Aumentar quantidade de ${p.name}`" @click="add(p.id)">+</button>
                  </div>
                </template>
              </div>
            </div>
          </article>
        </div>
      </section>

      <footer class="menu-foot muted">Cardápio feito com <NuxtLink to="/">Cardapie</NuxtLink></footer>
    </main>

    <button v-if="(count > 0 || pending || receipt) && !sheet" class="cart-bar" @click="receipt ? (sheet = true) : openCheckout()">
      <span><span v-if="!receipt" class="cart-count">{{ count }}</span> {{ receipt ? 'Ver confirmação' : 'Ir para o checkout' }}</span>
      <strong>{{ formatBrl(receipt ? receipt.total : pending ? pending.expectedTotal : total) }}</strong>
    </button>

    <div v-if="sheet" class="sheet-backdrop" @click.self="sheet = false">
      <section class="sheet" role="dialog" aria-label="Seu pedido">
        <header>
          <h2>Seu pedido</h2>
          <button class="x" aria-label="Fechar" @click="sheet = false"><AppIcon name="close" /></button>
        </header>

        <p v-if="checkoutNotice" class="notice" role="status">{{ checkoutNotice }}</p>
        <div v-if="receipt" class="order-confirmation">
          <span class="section-kicker">PEDIDO RECEBIDO</span>
          <h3>Pedido #{{ receipt.id.slice(0, 8).toUpperCase() }}</h3>
          <p>Enviado para {{ receipt.restaurantName }} · <strong>{{ formatBrl(receipt.total) }}</strong></p>
          <template v-if="receipt.paymentMethod === 'pix'">
            <div class="pix-box">
              <strong>Pagamento via Pix</strong>
              <template v-if="receipt.pixQrCode">
                <p>Escaneie o QR Code ou copie o código Pix para pagar no aplicativo do seu banco.</p>
                <img v-if="receipt.pixQrCodeBase64" :src="`data:image/png;base64,${receipt.pixQrCodeBase64}`" alt="QR Code Pix" class="pix-qr">
                <label>Código Pix <input :value="receipt.pixQrCode" readonly @focus="($event.target as HTMLInputElement).select()"></label>
                <button type="button" class="btn small" @click="copyPix">Copiar código Pix</button>
                <p class="pix-payment-status" :class="{ approved: receipt.paymentStatus === 'pago' }" role="status">
                  {{ receipt.paymentStatus === 'pago' ? 'Pagamento confirmado pelo Mercado Pago.' : 'Aguardando confirmação do pagamento…' }}
                </p>
              </template>
              <template v-else>
                <p>Copie a chave, pague no aplicativo do seu banco e confirme o pagamento com o restaurante.</p>
                <label>Chave Pix <input :value="receipt.pixKey" readonly @focus="($event.target as HTMLInputElement).select()"></label>
                <button type="button" class="btn small" @click="copyPix">Copiar chave Pix</button>
              </template>
            </div>
          </template>
          <a v-if="receipt.whatsapp" class="btn whatsapp block" :href="buildWhatsAppUrl(receipt.whatsapp, orderWhatsAppMessage(receipt))" target="_blank" rel="noopener"><AppIcon name="message" /> Enviar detalhes pelo WhatsApp</a>
          <button class="btn link block" @click="closeReceipt">Concluir</button>
        </div>
        <div v-else-if="pending" class="order-confirmation">
          <h3>Confirme o envio do pedido</h3>
          <p>Se a conexão falhou, o pedido pode já ter sido recebido. Tente novamente para confirmar sem criar outro.</p>
          <p><strong>{{ pending.customer.name }}</strong> · {{ formatBrl(pending.expectedTotal) }}</p>
          <p v-if="formError" class="error" role="alert">{{ formError }}</p>
          <button class="btn primary block" :disabled="sending" @click="retryOrder">{{ sending ? 'Enviando…' : 'Tentar novamente' }}</button>
          <button class="btn link block" :disabled="sending" @click="discardPending">Editar pedido</button>
        </div>
        <template v-else>
        <p v-if="lines.length === 0" class="muted center">Seu carrinho está vazio.</p>
        <ul class="cart-lines">
          <li v-for="l in lines" :key="l.item.productId">
            <div class="top">
              <span>{{ l.item.qty }}x {{ l.product.name }}</span>
              <strong>{{ formatBrl(l.product.price * l.item.qty) }}</strong>
            </div>
            <div class="stepper small">
              <button aria-label="Diminuir" @click="dec(l.item.productId)">−</button>
              <span>{{ l.item.qty }}</span>
              <button aria-label="Aumentar" @click="add(l.item.productId)">+</button>
            </div>
            <input v-model="l.item.note" type="text" maxlength="120" placeholder="Observação (ex.: sem cebola)">
          </li>
        </ul>

        <div v-if="lines.length > 0" class="checkout">
          <label>Seu nome <input v-model="customer.name" type="text" maxlength="60" autocomplete="name"></label>
          <label>Telefone com WhatsApp para contato <input v-model="customer.phone" type="tel" required maxlength="25" autocomplete="tel" placeholder="DDD + número"></label>
          <label v-if="paymentMethod === 'pix'">E-mail para o Pix <input v-model="customer.email" type="email" required maxlength="120" autocomplete="email" placeholder="voce@exemplo.com"></label>
          <div class="modes">
            <label><input v-model="customer.mode" type="radio" value="retirada"> Retirada</label>
            <label><input v-model="customer.mode" type="radio" value="entrega"> Entrega</label>
            <label><input v-model="customer.mode" type="radio" value="mesa"> Mesa</label>
          </div>
          <label v-if="customer.mode === 'entrega'">Endereço <input v-model="customer.address" type="text" maxlength="160" autocomplete="street-address" placeholder="Rua, número, bairro"></label>
          <label v-if="customer.mode === 'mesa'">Número da mesa <input v-model="customer.table" type="text" maxlength="10" inputmode="numeric"></label>
          <label>Observações <input v-model="customer.notes" type="text" maxlength="160" placeholder="Troco, alergias…"></label>
          <fieldset class="payment-methods">
            <legend>Pagamento</legend>
            <label><input v-model="paymentMethod" type="radio" value="combinar"> Combinar com o restaurante</label>
            <label v-if="r.pixAutomatic || r.pixKey"><input v-model="paymentMethod" type="radio" value="pix"> {{ r.pixAutomatic ? 'Pix automático' : 'Pix (confirmação manual)' }}</label>
          </fieldset>

          <p v-if="formError" class="error" role="alert">{{ formError }}</p>
          <p v-if="r.minimumOrder > 0 && total < r.minimumOrder" class="notice">
            Faltam {{ formatBrl(r.minimumOrder - total) }} para atingir o pedido mínimo.
          </p>
          <div v-if="customer.mode === 'entrega' && r.deliveryFee > 0" class="delivery-line">
            <span>Entrega</span>
            <strong>{{ formatBrl(r.deliveryFee) }}</strong>
          </div>
          <div class="total"><span>Total</span><strong>{{ formatBrl(checkoutTotal) }}</strong></div>
          <button type="button" class="btn primary block" :disabled="sending" @click="send">{{ sending ? 'Enviando…' : 'Enviar pedido' }}</button>
          <button class="btn link" @click="clear(); sheet = false">Limpar pedido</button>
        </div>
        </template>
      </section>
    </div>
  </div>
</template>
