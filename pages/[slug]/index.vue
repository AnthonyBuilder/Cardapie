<script setup lang="ts">
import { cartItemPrice, matchesProductSearch, type CartItem, type Product, type PublicRestaurant } from '../../utils/menu'
import { prepareRepeatOrder, type OrderHistoryEntry } from '../../utils/orderHistory'
import { orderTrackingPath, orderWhatsAppMessage, type OrderReceipt, type OrderRequest } from '../../utils/orders'
import { availablePaymentMethods, type ConfigurablePaymentMethod } from '../../utils/payments'
import { SITE_ORIGIN } from '../../utils/site'

const route = useRoute()
const slug = String(route.params.slug)

const { data: r } = await useFetch(`/api/public/${slug}`)
if (!r.value) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado', fatal: true })

useHead({
  title: `${r.value.name} — Cardápio`,
  link: [{ rel: 'canonical', href: `${SITE_ORIGIN}/${encodeURIComponent(slug)}` }],
  meta: [
    { name: 'description', content: r.value.description || `Cardápio digital de ${r.value.name}` },
    { name: 'theme-color', content: r.value.color },
  ],
})

const { items, qtyOf, add, dec, clear, removeSubmitted } = useCart(slug)
const { entries: history, historyError, loadHistory, rememberOrder, removeOrder, clearHistory } = useOrderHistory(slug)
const closing = useClosingNotice(() => r.value)

// ---------- lista ----------
const query = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
function clearSearch() {
  query.value = ''
  void nextTick(() => searchInput.value?.focus())
}
const matches = (p: Product) => matchesProductSearch(p, query.value)
const sections = computed(() =>
  r.value!.categories
    .map((c) => ({ ...c, products: r.value!.products.filter((p) => p.categoryId === c.id && matches(p)) }))
    .filter((s) => s.products.length > 0),
)
const searchCount = computed(() => sections.value.reduce((sum, section) => sum + section.products.length, 0))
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
const unavailableExtras = (item: CartItem, product: Product) =>
  (item.extraIds || []).filter((id) => !(product.extras || []).some((extra) => extra.id === id))
const total = computed(() => cartTotal(r.value!, items.value))
const coupon = ref<{ code: string; amount: number } | null>(null)
const couponLoading = ref(false)
const beforeDiscount = computed(() => total.value + (customer.mode === 'entrega' ? r.value!.deliveryFee : 0))
const couponDiscount = computed(() => Math.min(coupon.value?.amount ?? 0, beforeDiscount.value))
const checkoutTotal = computed(() =>
  beforeDiscount.value - couponDiscount.value,
)
watch(() => lines.value.length, (length) => {
  if (!length) { coupon.value = null; couponLoading.value = false }
})

const sheet = ref(false)
const customer = reactive({ name: '', phone: '', email: '', mode: 'retirada' as 'retirada' | 'entrega' | 'mesa', address: '', table: '', notes: '' })
const formError = ref('')
const paymentMethods = computed(() => availablePaymentMethods(r.value!))
const paymentMethod = ref<ConfigurablePaymentMethod | ''>(paymentMethods.value[0] ?? '')
const pending = ref<OrderRequest | null>(null)
const receipt = ref<OrderReceipt | null>(null)
const sending = ref(false)
const checkoutNotice = ref('')
const pendingKey = `cardapio-pending:${slug}`
const receiptKey = `cardapio-receipt:${slug}`
const origin = ref('')
const historyOpen = ref(false)
const historyNotice = ref('')
const repeatingId = ref('')
const trackingPath = computed(() => receipt.value ? orderTrackingPath(slug, receipt.value.id) : '')
onMounted(() => {
  origin.value = window.location.origin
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
    if (!rememberOrder(result)) {
      checkoutNotice.value = `${checkoutNotice.value ? `${checkoutNotice.value} ` : ''}O pedido foi recebido, mas não foi possível salvá-lo no histórico deste navegador.`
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
  if (couponLoading.value) return (formError.value = 'Aguarde a consulta do cupom.')
  if (!customer.name.trim()) return (formError.value = 'Informe seu nome.')
  if (!customer.phone.trim()) return (formError.value = 'Informe seu telefone para contato.')
  if (!normalizePhone(customer.phone)) return (formError.value = 'Telefone inválido. Use DDD + número.')
  if (customer.mode === 'entrega' && !customer.address.trim()) return (formError.value = 'Informe o endereço de entrega.')
  if (customer.mode === 'mesa' && !customer.table.trim()) return (formError.value = 'Informe o número da mesa.')
  if (r.value!.minimumOrder > 0 && total.value < r.value!.minimumOrder) {
    return (formError.value = `Pedido mínimo de ${formatBrl(r.value!.minimumOrder)}.`)
  }
  if (lines.value.length > 100) return (formError.value = 'O pedido permite até 100 itens diferentes.')
  const selectedPayment = checkoutTotal.value === 0 ? 'sem_pagamento' : paymentMethod.value
  if (!selectedPayment || (selectedPayment !== 'sem_pagamento' && !paymentMethods.value.includes(selectedPayment))) {
    return (formError.value = 'Escolha uma forma de pagamento disponível.')
  }
  try { localStorage.setItem('cardapio-customer', JSON.stringify({ name: customer.name, address: customer.address })) } catch { /* ignora */ }
  pending.value = {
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
  coupon.value = null
  formError.value = ''
}

async function copyPix() {
  if (!receipt.value) return
  try {
    await navigator.clipboard.writeText(receipt.value.pixKey)
    checkoutNotice.value = 'Chave Pix copiada.'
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
  coupon.value = null
  sheet.value = false
}

function toggleHistory() {
  historyOpen.value = !historyOpen.value
  historyNotice.value = ''
  if (historyOpen.value) loadHistory()
}

function deleteHistoryOrder(id: string) {
  if (!confirm('Remover este pedido do histórico deste navegador? O pedido no restaurante não será alterado.')) return
  historyNotice.value = removeOrder(id) ? 'Pedido removido do histórico deste navegador.' : ''
}

function deleteAllHistory() {
  if (!confirm('Limpar o histórico deste restaurante neste navegador? Os pedidos no restaurante não serão alterados.')) return
  historyNotice.value = clearHistory() ? 'Histórico deste navegador limpo.' : ''
}

async function repeatOrder(entry: OrderHistoryEntry) {
  if (repeatingId.value) return
  historyNotice.value = ''
  if (pending.value || receipt.value || sending.value) {
    historyNotice.value = 'Conclua ou confirme o pedido em andamento antes de pedir novamente.'
    return
  }
  repeatingId.value = entry.id
  let current: PublicRestaurant
  try {
    current = await $fetch<PublicRestaurant>(`/api/public/${encodeURIComponent(slug)}`)
    if (!current || !Array.isArray(current.products)) throw new Error('Cardápio inválido.')
  } catch {
    historyNotice.value = 'Não foi possível consultar o cardápio atual. Tente novamente; seu carrinho não foi alterado.'
    repeatingId.value = ''
    return
  }
  try {
    if (pending.value || receipt.value || sending.value) {
      historyNotice.value = 'Conclua ou confirme o pedido em andamento antes de pedir novamente.'
      return
    }
    const prepared = prepareRepeatOrder(entry, current.products)
    if (!prepared.items.length) {
      historyNotice.value = 'Nenhum produto deste pedido está disponível no cardápio atual. Seu carrinho não foi alterado.'
      return
    }
    const changes: string[] = []
    if (items.value.length) changes.push('Seu carrinho atual será substituído.')
    if (customer.notes) changes.push('A observação atual do pedido será apagada.')
    if (prepared.unavailableProducts.length) changes.push(`Produtos indisponíveis serão removidos: ${prepared.unavailableProducts.join(', ')}.`)
    if (prepared.unavailableExtras.length) changes.push(`Adicionais indisponíveis serão removidos: ${prepared.unavailableExtras.join(', ')}.`)
    if (prepared.changedNames.length) changes.push(`Nomes alterados: ${prepared.changedNames.join(', ')}.`)
    if (prepared.changedPrices.length) changes.push(`Preços alterados: ${prepared.changedPrices.join(', ')}.`)
    if (changes.length && !confirm(`${changes.join('\n')}\n\nDeseja continuar e revisar o carrinho?`)) return
    r.value = current
    items.value = prepared.items
    customer.notes = ''
    formError.value = ''
    historyOpen.value = false
    checkoutNotice.value = 'Itens carregados com os preços atuais. As observações anteriores não foram copiadas; revise o pedido antes de enviar.'
    sheet.value = true
  } finally {
    repeatingId.value = ''
  }
}

function createOrderId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().replace(/-/g, '')
  const bytes = new Uint8Array(16)
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes)
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  return [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('')
}
</script>

<template>
  <div v-if="r" class="menu-page menu-refresh" :style="{ '--brand': r.color }">
    <header>
      <div class="menu-topline">
        <NuxtLink class="menu-top-brand" to="/"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardápie<span class="brand-dot">.</span></span></NuxtLink>
        <span class="menu-top-caption">O CARDÁPIO DIGITAL DE {{ r.name }}</span>
        <button v-if="count > 0" class="menu-top-order" @click="sheet = true"><AppIcon name="cart" /> Meu pedido <span>{{ count }}</span></button>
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
      <section class="customer-history" aria-label="Histórico de pedidos">
        <button type="button" class="customer-history-toggle" :aria-expanded="historyOpen" aria-controls="customer-history-content" @click="toggleHistory">
          <span class="customer-history-icon"><AppIcon name="clock" /></span>
          <span class="customer-history-title"><strong>Meus pedidos</strong><small>Acompanhe ou peça novamente</small></span>
          <span class="customer-history-toggle-label">{{ historyOpen ? 'Fechar' : 'Abrir' }} <AppIcon name="chevron" :class="{ expanded: historyOpen }" /></span>
        </button>
        <div id="customer-history-content" :inert="!historyOpen" :aria-hidden="!historyOpen">
          <Transition name="disclosure">
            <div v-if="historyOpen" class="disclosure-panel">
              <div class="disclosure-inner">
        <div class="customer-history-content">
          <p v-if="historyError" class="error" role="alert">{{ historyError }}</p>
          <p v-if="historyNotice" class="notice" role="status">{{ historyNotice }}</p>
          <div v-if="!history.length && !historyError" class="customer-history-empty">
            <strong>Você ainda não tem pedidos salvos.</strong>
            <span>Depois de fazer um pedido, você poderá encontrá-lo aqui.</span>
          </div>
          <ol v-if="history.length" class="customer-history-list">
            <li v-for="entry in history" :key="entry.id" class="customer-history-order">
              <div class="customer-history-order-head">
                <div><strong>Pedido #{{ entry.id.slice(0, 8).toUpperCase() }}</strong><time :datetime="new Date(entry.createdAt).toISOString()">{{ new Date(entry.createdAt).toLocaleString('pt-BR') }}</time></div>
                <span>Total anterior <strong>{{ formatBrl(entry.total) }}</strong></span>
              </div>
              <ul><li v-for="item in entry.items" :key="item.productId">{{ item.qty }}× {{ item.name }}<small v-if="item.extras.length">Adicionais: {{ item.extras.map((extra) => extra.name).join(', ') }}</small></li></ul>
              <div class="customer-history-actions">
                <button type="button" class="btn small primary" :disabled="!!repeatingId" @click="repeatOrder(entry)">{{ repeatingId === entry.id ? 'Consultando cardápio…' : 'Pedir novamente' }}</button>
                <NuxtLink class="btn small" :to="orderTrackingPath(slug, entry.id)">Acompanhar pedido</NuxtLink>
                <button type="button" class="btn small ghost" :disabled="!!repeatingId" :aria-label="`Remover pedido ${entry.id.slice(0, 8).toUpperCase()} do histórico`" @click="deleteHistoryOrder(entry.id)">Remover</button>
              </div>
            </li>
          </ol>
          <p v-if="history.length" class="customer-history-tip">Ao pedir novamente, confira os itens e preços. Dados de contato e observações não são salvos no histórico.</p>
          <button v-if="history.length || historyError" type="button" class="btn small ghost" :disabled="!!repeatingId" @click="deleteAllHistory">Limpar histórico</button>
          <p class="customer-history-privacy">Até 20 pedidos deste restaurante ficam salvos só neste navegador. Outras pessoas neste dispositivo podem vê-los. Limpar os dados do navegador apaga o histórico.</p>
        </div>
              </div>
            </div>
          </Transition>
        </div>
      </section>
      <div class="menu-intro">
        <div><span class="menu-section-kicker">ESCOLHA SEUS FAVORITOS</span><h2>O que vai pedir hoje<span>.</span></h2><p>Explore nosso cardápio e encontre algo para você.</p></div>
        <div class="menu-search">
          <label for="menu-search">Encontre um produto</label>
          <div class="search-wrap">
            <AppIcon name="search" /><input id="menu-search" ref="searchInput" v-model="query" class="search" type="search" placeholder="Buscar por nome ou descrição…" autocomplete="off">
            <button v-if="query" class="menu-search-clear" type="button" aria-label="Limpar busca" @click="clearSearch"><AppIcon name="close" /></button>
          </div>
        </div>
      </div>
      <p v-if="query.trim()" class="menu-search-result" role="status">{{ searchCount }} {{ searchCount === 1 ? 'produto encontrado' : 'produtos encontrados' }}</p>
      <nav v-if="!query && r.categories.length > 1" class="menu-categories" aria-label="Categorias do cardápio">
        <div class="menu-categories-heading"><strong>Categorias</strong><span>Toque para explorar</span></div>
        <div class="menu-category-list">
          <button v-for="s in sections" :key="s.id" class="chip" :aria-label="`Ir para a categoria ${s.name}`" @click="scrollTo(s.id)">{{ s.name }} <AppIcon name="arrow-right" /></button>
        </div>
      </nav>
      <p v-if="!r.open" class="notice">Estamos fechados agora. Você pode montar o pedido e enviá-lo, e respondemos quando abrirmos.</p>
      <p v-else-if="closing" class="notice closing-notice" role="status"><AppIcon name="clock" /><span>Fechamento previsto para <strong>{{ closing.time }}</strong>, em até {{ closing.minutes }} {{ closing.minutes === 1 ? 'minuto' : 'minutos' }}.</span></p>
      <p v-if="r.products.length === 0" class="menu-empty">O cardápio ainda está sendo montado.</p>
      <p v-else-if="sections.length === 0" class="menu-empty">Nenhum item encontrado para “{{ query }}”.</p>

      <section v-for="s in sections" :id="`cat-${s.id}`" :key="s.id" class="category" :aria-labelledby="`category-heading-${s.id}`">
        <div class="category-heading"><div><span class="menu-section-kicker">CATEGORIA</span><h2 :id="`category-heading-${s.id}`">{{ s.name }}</h2></div><span>{{ s.products.length }} {{ s.products.length === 1 ? 'item' : 'itens' }}</span></div>
        <div class="menu-items">
          <article v-for="p in s.products" :key="p.id" class="product" :class="{ out: !p.available }">
            <NuxtLink class="menu-product-image" :to="`/produto/${r.slug}/${p.id}`" :aria-label="`Ver detalhes de ${p.name}`">
              <img v-if="p.image" :src="p.image" alt="" loading="lazy" referrerpolicy="no-referrer">
              <span v-else class="menu-product-placeholder"><AppIcon name="image" /></span>
            </NuxtLink>
            <div class="text">
              <div><h3><NuxtLink class="product-title-link" :to="`/produto/${r.slug}/${p.id}`">{{ p.name }}</NuxtLink></h3>
                <p v-if="p.description" class="desc">{{ p.description }}</p>
                <PhotoCredit :image="p.image" />
                <div class="menu-product-links">
                  <p v-if="p.extras?.length" class="menu-product-extras">Com adicionais opcionais</p>
                  <NuxtLink class="product-more" :to="`/produto/${r.slug}/${p.id}`">Ver detalhes <AppIcon name="arrow-up-right" /></NuxtLink>
                </div>
              </div>
              <div class="row">
                <span class="menu-product-price"><small>Preço</small><strong class="price">{{ formatBrl(p.price) }}</strong></span>
                <span v-if="!p.available" class="badge off">Indisponível</span>
                <template v-else>
                  <button v-if="qtyOf(p.id) === 0" class="btn small primary" :aria-label="`Adicionar ${p.name} ao pedido`" @click="add(p.id)"><AppIcon name="plus" /> Adicionar</button>
                  <div v-else class="stepper" role="group" :aria-label="`Quantidade de ${p.name}`">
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

      <footer class="menu-foot muted">Cardápio feito com <NuxtLink to="/">Cardápie</NuxtLink><span class="menu-legal-links"><NuxtLink to="/termos">Termos de Uso</NuxtLink><NuxtLink to="/privacidade">Privacidade</NuxtLink></span></footer>
    </main>

    <button v-if="(count > 0 || pending || receipt) && !sheet" class="cart-bar" type="button" @click="sheet = true">
      <span class="cart-bar-action"><span v-if="!receipt && !pending" class="cart-count" aria-hidden="true">{{ count }}</span><span><strong>{{ receipt ? 'Ver confirmação' : pending ? 'Continuar pedido' : 'Ver meu pedido' }}</strong><small v-if="!receipt && !pending">{{ count }} {{ count === 1 ? 'item' : 'itens' }} no carrinho</small></span></span>
      <span class="cart-bar-total"><small>{{ receipt || pending ? 'Total' : 'Subtotal' }}</small><strong>{{ formatBrl(receipt ? receipt.total : pending ? pending.expectedTotal : total) }}</strong></span>
    </button>

    <div v-if="sheet" class="sheet-backdrop" @click.self="sheet = false">
      <section class="sheet" role="dialog" aria-label="Seu pedido">
        <header>
          <div><h2>Seu pedido</h2><p v-if="!receipt && !pending && lines.length" class="sheet-subtitle">Revise os itens e informe seus dados para enviar.</p></div>
          <button class="x" aria-label="Fechar" @click="sheet = false"><AppIcon name="close" /></button>
        </header>

        <p v-if="checkoutNotice" class="notice" role="status">{{ checkoutNotice }}</p>
        <div v-if="receipt" class="order-confirmation">
          <span class="section-kicker">PEDIDO RECEBIDO</span>
          <h3>Pedido #{{ receipt.id.slice(0, 8).toUpperCase() }}</h3>
          <p>Enviado para {{ receipt.restaurantName }} · <strong>{{ formatBrl(receipt.total) }}</strong></p>
          <NuxtLink class="btn block" :to="trackingPath">Acompanhar pedido</NuxtLink>
          <template v-if="receipt.paymentMethod === 'pix'">
            <div class="pix-box">
              <strong>Pagamento via Pix</strong>
              <p>Copie a chave, pague no aplicativo do seu banco e confirme o pagamento com o restaurante.</p>
              <label>Chave Pix <input :value="receipt.pixKey" readonly @focus="($event.target as HTMLInputElement).select()"></label>
              <button type="button" class="btn small" @click="copyPix">Copiar chave Pix</button>
            </div>
          </template>
          <a v-if="receipt.whatsapp && origin" class="btn whatsapp block" :href="buildWhatsAppUrl(receipt.whatsapp, orderWhatsAppMessage(receipt, `${origin}${trackingPath}`))" target="_blank" rel="noopener"><AppIcon name="message" /> Enviar detalhes pelo WhatsApp</a>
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
        <div v-if="lines.length" class="cart-section-heading"><h3>Itens do pedido</h3><span>{{ count }} {{ count === 1 ? 'item' : 'itens' }}</span></div>
        <ul class="cart-lines">
          <li v-for="l in lines" :key="l.item.productId">
            <div class="cart-item-heading">
              <img v-if="l.product.image" class="cart-item-image" :src="l.product.image" alt="" referrerpolicy="no-referrer">
              <span v-else class="cart-item-image cart-item-placeholder" aria-hidden="true"><AppIcon name="image" /></span>
              <span class="cart-item-name"><strong>{{ l.product.name }}</strong><small>Valor por unidade: {{ formatBrl(cartItemPrice(l.product, l.item)) }}</small></span>
              <strong class="cart-item-price">{{ formatBrl(cartItemPrice(l.product, l.item) * l.item.qty) }}</strong>
            </div>
            <PhotoCredit :image="l.product.image" />
            <div class="cart-item-quantity">
              <span>Quantidade</span>
              <div class="stepper" role="group" :aria-label="`Quantidade de ${l.product.name}`">
                <button :aria-label="`Diminuir quantidade de ${l.product.name}`" @click="dec(l.item.productId)">−</button>
                <span>{{ l.item.qty }}</span>
                <button :aria-label="`Aumentar quantidade de ${l.product.name}`" @click="add(l.item.productId)">+</button>
              </div>
            </div>
            <fieldset v-if="l.product.extras?.length" class="payment-methods">
              <legend>Adicionais por unidade</legend>
              <label v-for="extra in l.product.extras" :key="extra.id">
                <input v-model="l.item.extraIds" type="checkbox" :value="extra.id"> {{ extra.name }} (+ {{ formatBrl(extra.price) }})
              </label>
            </fieldset>
            <div v-if="unavailableExtras(l.item, l.product).length" class="notice">
              Alguns adicionais não estão mais disponíveis.
              <button type="button" class="btn small" @click="l.item.extraIds = (l.item.extraIds || []).filter((id) => !unavailableExtras(l.item, l.product).includes(id))">Remover adicionais indisponíveis</button>
            </div>
            <label class="cart-item-note">Observação do item <span>· opcional</span><input v-model="l.item.note" type="text" maxlength="120" placeholder="Ex.: sem cebola"></label>
          </li>
        </ul>

        <div v-if="lines.length > 0" class="checkout">
          <div class="checkout-section">
            <h3>Seus dados</h3>
            <p>O restaurante usará estas informações para entrar em contato.</p>
            <div class="checkout-contact-fields">
              <label>Seu nome <input v-model="customer.name" type="text" maxlength="60" autocomplete="name"></label>
              <label>WhatsApp para contato <input v-model="customer.phone" type="tel" required maxlength="25" autocomplete="tel" placeholder="DDD + número"></label>
            </div>
          </div>
          <div class="checkout-section">
            <fieldset class="checkout-receiving">
              <legend>Como deseja receber?</legend>
              <div class="modes">
                <label :class="{ selected: customer.mode === 'retirada' }"><input v-model="customer.mode" type="radio" value="retirada"> Retirada</label>
                <label :class="{ selected: customer.mode === 'entrega' }"><input v-model="customer.mode" type="radio" value="entrega"> Entrega</label>
                <label :class="{ selected: customer.mode === 'mesa' }"><input v-model="customer.mode" type="radio" value="mesa"> Mesa</label>
              </div>
            </fieldset>
            <label v-if="customer.mode === 'entrega'">Endereço <input v-model="customer.address" type="text" maxlength="160" autocomplete="street-address" placeholder="Rua, número, bairro"></label>
            <label v-if="customer.mode === 'mesa'">Número da mesa <input v-model="customer.table" type="text" maxlength="10" inputmode="numeric"></label>
            <label>Observações do pedido <span class="checkout-optional">· opcional</span><input v-model="customer.notes" type="text" maxlength="160" placeholder="Troco, alergias…"></label>
          </div>
          <div class="checkout-section">
            <PaymentMethodPicker v-model="paymentMethod" :methods="paymentMethods" :total="checkoutTotal" />
          </div>
          <div class="checkout-section">
            <CouponInput v-model:coupon="coupon" :slug="slug" :disabled="sending" @busy="couponLoading = $event" />
          </div>

          <p v-if="formError" class="error" role="alert">{{ formError }}</p>
          <p v-if="r.minimumOrder > 0 && total < r.minimumOrder" class="notice">
            Faltam {{ formatBrl(r.minimumOrder - total) }} para atingir o pedido mínimo.
          </p>
          <div class="checkout-totals">
            <div class="delivery-line"><span>Subtotal dos itens</span><strong>{{ formatBrl(total) }}</strong></div>
            <div v-if="customer.mode === 'entrega' && r.deliveryFee > 0" class="delivery-line">
              <span>Entrega</span>
              <strong>{{ formatBrl(r.deliveryFee) }}</strong>
            </div>
            <div v-if="coupon" class="delivery-line"><span>Desconto do cupom</span><strong>-{{ formatBrl(couponDiscount) }}</strong></div>
            <div class="total"><span>Total</span><strong>{{ formatBrl(checkoutTotal) }}</strong></div>
          </div>
          <p class="checkout-legal">Consulte os <NuxtLink to="/termos" target="_blank" rel="noopener">Termos de Uso</NuxtLink> e a <NuxtLink to="/privacidade" target="_blank" rel="noopener">Política de Privacidade</NuxtLink>.</p>
          <button type="button" class="btn primary block" :disabled="sending || couponLoading" @click="send">{{ sending ? 'Enviando…' : 'Enviar pedido' }}</button>
          <button class="btn link" @click="clear(); coupon = null; sheet = false">Limpar pedido</button>
        </div>
        </template>
      </section>
    </div>
  </div>
</template>
