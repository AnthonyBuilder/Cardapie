<script setup lang="ts">
import { formatBrl, PLAN_LIMITS, type Restaurant, type Product } from '../../utils/menu'
import { CLOSING_DAYS, emptyClosingTimes } from '../../utils/closing'
import { PRO_PRICE_CENTS } from '../../utils/plans'
import { PAYMENT_OPTIONS, availablePaymentMethods } from '../../utils/payments'
import { isOpenFoodFactsImage } from '../../utils/openFoodFacts'
import { useClosingNotice } from '~/composables/useClosingNotice'

useHead({ title: 'Painel — Cardavo', meta: [{ name: 'robots', content: 'noindex' }] })

const route = useRoute()
const router = useRouter()
const r = ref<Restaurant | null>(null)
const saved = ref('')
const tab = ref<'cardapio' | 'pedidos' | 'restaurante' | 'divulgar' | 'conta'>(route.query.secao === 'pedidos' ? 'pedidos' : 'cardapio')
type ProductSection = 'products' | 'archived' | `category:${string}`
const categorySection = (id: string): ProductSection => `category:${id}`
const productSection = ref<ProductSection>('products')
const restaurantSection = ref<'identity' | 'contact' | 'payments' | 'address' | 'coupons'>('identity')
const couponsVisited = ref(false)
const productSections = computed<ReadonlyArray<{ id: ProductSection; label: string; icon: 'menu' | 'orders' }>>(() => [
  { id: 'products', label: 'Todas as categorias', icon: 'menu' },
  ...(r.value?.categories ?? []).map((category) => ({
    id: categorySection(category.id),
    label: category.name.trim() || 'Categoria sem nome',
    icon: 'menu' as const,
  })),
  { id: 'archived', label: 'Produtos arquivados', icon: 'orders' },
])
const restaurantSections = [
  { id: 'identity', label: 'Identidade', icon: 'store' },
  { id: 'contact', label: 'Contato e horários', icon: 'clock' },
  { id: 'payments', label: 'Pedidos e pagamento', icon: 'card' },
  { id: 'address', label: 'Link do cardápio', icon: 'link' },
  { id: 'coupons', label: 'Cupons de desconto', icon: 'ticket' },
] as const
function selectRestaurantSection(section: typeof restaurantSection.value) {
  restaurantSection.value = section
  if (section === 'coupons') couponsVisited.value = true
}
const saving = ref(false)
const notice = ref('')
const error = ref('')
const openId = ref('') // produto expandido
const uploading = ref(false)
const accountEmail = ref('')
const ordersRefresh = ref(0)
const savedClosing = ref<{ open: boolean; closingTimes?: string[] } | null>(null)
const closing = useClosingNotice(() => savedClosing.value)
const showGuide = ref(route.query.boasVindas === '1')
const setupSection = ref<HTMLElement | null>(null)
const guideHeading = ref<HTMLElement | null>(null)
const guideOpenButton = ref<HTMLButtonElement | null>(null)

const dirty = computed(() => !!r.value && JSON.stringify(r.value) !== saved.value)
const publicUrl = computed(() => (r.value ? `${location.origin}/${r.value.slug}` : ''))
const limit = computed(() => PLAN_LIMITS[r.value?.plan || 'free'].products)
const photoCreditImage = computed(() => r.value?.products.find((product) => isOpenFoodFactsImage(product.image))?.image)
const archivedPhotoCreditImage = computed(() => r.value?.archivedProducts?.find((product) => isOpenFoodFactsImage(product.image))?.image)
const archivedGroups = computed(() => {
  const categories = r.value?.categories ?? []
  const products = r.value?.archivedProducts ?? []
  const groups = categories.map((category) => ({
    id: category.id,
    name: category.name.trim() || 'Categoria sem nome',
    removed: false,
    products: products.filter((product) => product.categoryId === category.id),
  })).filter((group) => group.products.length)
  const withoutCategory = products.filter((product) => !categories.some((category) => category.id === product.categoryId))
  if (withoutCategory.length) groups.push({ id: '', name: 'Categoria removida', removed: true, products: withoutCategory })
  return groups
})

async function openGuide() {
  showGuide.value = true
  await nextTick()
  guideHeading.value?.focus({ preventScroll: true })
}

async function closeGuide() {
  showGuide.value = false
  await nextTick()
  guideOpenButton.value?.focus({ preventScroll: true })
  if (route.query.boasVindas === '1') {
    const query = { ...route.query }
    delete query.boasVindas
    try {
      const failure = await router.replace({ query })
      if (failure) error.value = 'Não foi possível atualizar o endereço do painel.'
    } catch {
      error.value = 'Não foi possível atualizar o endereço do painel.'
    }
  }
}

async function goToSetup(section: 'restaurante' | 'cardapio') {
  if (section === 'restaurante') restaurantSection.value = 'identity'
  else productSection.value = 'products'
  tab.value = section
  await nextTick()
  setupSection.value?.focus({ preventScroll: true })
  setupSection.value?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
}

function flash(text: string) {
  notice.value = text
  setTimeout(() => { if (notice.value === text) notice.value = '' }, 2500)
}
const errMsg = (e: any, fallback: string) => e?.data?.statusMessage || e?.statusMessage || fallback

async function load() {
  try {
    const session = await $fetch<{ user: { email: string } | null }>('/api/auth/me')
    accountEmail.value = session.user?.email || ''
    const data = await $fetch<Restaurant>('/api/restaurant')
    data.plan = data.plan === 'pro' ? 'pro' : 'free'
    data.deliveryFee = typeof data.deliveryFee === 'number' ? data.deliveryFee : 0
    data.minimumOrder = typeof data.minimumOrder === 'number' ? data.minimumOrder : 0
    data.pixKey = typeof data.pixKey === 'string' ? data.pixKey : ''
    data.paymentMethods ??= availablePaymentMethods(data)
    data.closingTimes ??= emptyClosingTimes()
    r.value = data
    saved.value = JSON.stringify(data)
    savedClosing.value = { open: data.open, closingTimes: [...data.closingTimes] }
  } catch (e: any) {
    if ((e?.statusCode ?? e?.response?.status) === 401) { await navigateTo('/entrar'); return }
    error.value = errMsg(e, 'Não foi possível carregar o painel.')
  }
}

async function save() {
  if (!r.value) return
  saving.value = true
  error.value = ''
  try {
    const data = await $fetch<Restaurant>('/api/restaurant', { method: 'PUT', body: r.value })
    r.value = data
    saved.value = JSON.stringify(data)
    savedClosing.value = { open: data.open, closingTimes: data.closingTimes?.slice() }
    flash('Alterações salvas ✔')
  } catch (e: any) {
    error.value = errMsg(e, 'Não foi possível salvar.')
  } finally {
    saving.value = false
  }
}

async function logout() {
  try {
    await $fetch('/api/auth/logout', { method: 'POST' })
    await navigateTo('/entrar')
  } catch (e: any) {
    error.value = errMsg(e, 'Não foi possível sair. Tente novamente.')
  }
}

async function openProPage() {
  error.value = ''
  await navigateTo('/painel/pro')
}

// ---------- categorias e produtos ----------
const productsOf = (categoryId: string) => r.value!.products.filter((p) => p.categoryId === categoryId)

async function addCategory() {
  const category = { id: newId(), name: 'Nova categoria' }
  r.value!.categories.push(category)
  if (productSection.value !== 'products') productSection.value = categorySection(category.id)
  await nextTick()
  const input = document.getElementById(`category-name-${category.id}`)
  if (input instanceof HTMLInputElement) { input.focus(); input.select() }
}
function moveCategory(index: number, dir: -1 | 1) {
  const list = r.value!.categories
  const j = index + dir
  if (j < 0 || j >= list.length) return
  ;[list[index], list[j]] = [list[j], list[index]]
}
function removeCategory(id: string) {
  const n = productsOf(id).length
  if (!confirm(n ? `Excluir a categoria e arquivar seus ${n} produto(s)?` : 'Excluir esta categoria?')) return
  if (productsOf(id).some((p) => p.id === openId.value)) openId.value = ''
  if (productSection.value === categorySection(id)) productSection.value = 'products'
  r.value!.categories = r.value!.categories.filter((c) => c.id !== id)
  r.value!.products = r.value!.products.filter((p) => p.categoryId !== id)
}
async function addProduct(categoryId: string) {
  if (r.value!.products.length >= limit.value) {
    error.value = `Seu plano permite até ${limit.value} produtos.`
    return
  }
  const p: Product = { id: newId(), categoryId, name: 'Novo item', description: '', price: 0, image: '', available: true }
  r.value!.products.push(p)
  openId.value = p.id
  await focusProductName(p.id, true)
}
async function focusProductName(id: string, select = false) {
  await nextTick()
  const input = document.getElementById(`product-name-${id}`)
  if (input instanceof HTMLInputElement) {
    input.focus()
    if (select) input.select()
  }
  async function changeProductCategory(product: Product) {
    await nextTick()
    if (productSection.value !== 'products') productSection.value = categorySection(product.categoryId)
    await focusProductName(product.id)
  }
}
async function closeProduct(id: string) {
  openId.value = ''
  await nextTick()
  document.getElementById(`product-toggle-${id}`)?.focus()
}
function removeProduct(id: string) {
  if (!confirm('Arquivar este produto? Ele deixará de aparecer no cardápio.')) return
  r.value!.products = r.value!.products.filter((p) => p.id !== id)
  if (openId.value === id) openId.value = ''
}
function setStock(product: Product, event: Event) {
  const value = (event.target as HTMLInputElement).value
  if (value === '') product.stockUnlimited = true
  else {
    product.stock = Number(value)
    delete product.stockUnlimited
  }
}
function restoreProduct(product: Product) {
  if (r.value!.products.length >= limit.value) {
    error.value = `Seu plano permite até ${limit.value} produtos.`
    return
  }
  const category = r.value!.categories.find((item) => item.id === product.categoryId) || r.value!.categories[0]
  if (!category) {
    error.value = 'Crie uma categoria antes de restaurar o produto.'
    return
  }
  r.value!.products.push({ ...product, categoryId: category.id })
  r.value!.archivedProducts = (r.value!.archivedProducts || []).filter((item) => item.id !== product.id)
}
function addExtra(product: Product) {
  product.extras ||= []
  if (product.extras.length >= 20) {
    error.value = 'Cada produto permite até 20 adicionais.'
    return
  }
  product.extras.push({ id: newId(), name: 'Novo adicional', price: 0 })
}

async function pickImage(e: Event, apply: (url: string) => void) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    const dataUrl = await fileToDataUrl(file)
    const { url } = await $fetch<{ url: string }>('/api/upload', { method: 'POST', body: { dataUrl } })
    apply(url)
  } catch (err: any) {
    error.value = errMsg(err, err?.message || 'Não foi possível enviar a imagem.')
  } finally {
    uploading.value = false
  }
}

// ---------- divulgação ----------
const qrCanvas = ref<HTMLCanvasElement | null>(null)
watch([tab, publicUrl], async () => {
  if (tab.value !== 'divulgar' || !publicUrl.value) return
  await nextTick()
  const mod: any = await import('qrcode')
  const QR = mod.default || mod
  if (qrCanvas.value) await QR.toCanvas(qrCanvas.value, publicUrl.value, { width: 260, margin: 2 })
})
function downloadQr() {
  if (!qrCanvas.value || !r.value) return
  const a = document.createElement('a')
  a.href = qrCanvas.value.toDataURL('image/png')
  a.download = `qrcode-${r.value.slug}.png`
  a.click()
}
async function copyLink() {
  try { await navigator.clipboard.writeText(publicUrl.value); flash('Link copiado ✔') } catch { flash('Copie o link manualmente.') }
}

onMounted(() => {
  load()
  window.addEventListener('beforeunload', (ev) => { if (dirty.value) { ev.preventDefault(); ev.returnValue = '' } })
})
</script>

<template>
  <div class="panel-page">
    <header class="panel-top">
      <NuxtLink to="/" class="brand"><span class="brand-mark" aria-hidden="true">c<span>.</span></span><span>cardavo<span class="brand-dot">.</span></span></NuxtLink>
      <span class="panel-top-label">ÁREA DO RESTAURANTE</span>
      <div class="grow" />
      <a v-if="r" class="btn ghost panel-secondary panel-top-menu" :href="`/${r.slug}`" target="_blank" rel="noopener" aria-label="Ver cardápio (abre em nova aba)" title="Ver cardápio"><AppIcon class="panel-menu-icon" name="menu" /> <span>Ver cardápio</span> <AppIcon class="panel-external-icon" name="external" /></a>
      <button v-if="r && r.plan === 'free'" class="btn primary panel-top-pro" :disabled="saving" @click="openProPage">Conhecer Pro · {{ formatBrl(PRO_PRICE_CENTS) }}/mês</button>
      <button class="btn primary panel-top-save" :disabled="!dirty || saving" :aria-label="saving ? 'Salvando alterações' : dirty ? 'Salvar alterações' : 'Tudo salvo'" @click="save"><span class="panel-save-desktop">{{ saving ? 'Salvando…' : dirty ? 'Salvar alterações' : 'Tudo salvo' }}</span><span class="panel-save-mobile">{{ saving ? 'Salvando…' : dirty ? 'Salvar' : 'Tudo salvo' }}</span></button>
      <button class="btn ghost panel-secondary panel-top-logout" aria-label="Sair" title="Sair" @click="logout"><AppIcon name="logout" /> <span>Sair</span></button>
    </header>

    <button v-if="r && r.plan === 'free'" type="button" class="panel-mobile-pro" :disabled="saving" @click="openProPage">
      <span class="panel-mobile-pro-icon"><AppIcon name="sparkle" /></span>
      <span class="panel-mobile-pro-copy"><strong>Conheça o plano Pro</strong><small>Mais recursos para seu restaurante · {{ formatBrl(PRO_PRICE_CENTS) }}/mês</small></span>
      <AppIcon name="arrow-right" />
    </button>

    <p v-if="!r && !error" class="muted center pad">Carregando…</p>
    <p v-if="error" class="error pad" role="alert">{{ error }}</p>
    <p v-if="notice" class="toast">{{ notice }}</p>
    <OrderAlerts v-if="r?.plan === 'pro'" @new-orders="ordersRefresh++" @open-orders="tab = 'pedidos'" />

    <template v-if="r">
      <div class="panel-intro">
        <div><span class="section-kicker">SEU ESPAÇO, SEU JEITO</span><h1>Olá, {{ r.name }}<span class="brand-dot">.</span></h1><p>Seu cardápio está nas suas mãos. O que vamos atualizar hoje?</p><button v-if="!showGuide" ref="guideOpenButton" type="button" class="panel-guide-open" @click="openGuide"><AppIcon name="sparkle" /> Ver guia de primeiros passos</button></div>
        <div class="panel-status"><span :class="['status-dot', { closed: !r.open }]" /><span>{{ r.open ? 'Restaurante aberto' : 'Restaurante fechado' }}<small>{{ r.plan === 'pro' ? 'Plano Pro' : 'Plano Grátis' }}</small></span></div>
      </div>
      <section v-if="showGuide" class="welcome-guide" aria-labelledby="welcome-guide-title">
        <div class="welcome-guide-header">
          <div><span class="section-kicker">BOAS-VINDAS AO CARDAVO</span><h2 id="welcome-guide-title" ref="guideHeading" tabindex="-1">Vamos montar seu cardápio?</h2><p>Em dois passos, seu restaurante estará pronto para ser apresentado aos clientes.</p></div>
          <button type="button" class="icon welcome-guide-close" aria-label="Fechar guia de primeiros passos" @click="closeGuide"><AppIcon name="close" /></button>
        </div>
        <ol class="welcome-guide-steps">
          <li class="welcome-guide-step">
            <span class="welcome-guide-number" aria-hidden="true">1</span>
            <div class="welcome-guide-content"><h3>Complete seu restaurante</h3><p>Adicione logo, contato, endereço e horário para seus clientes conhecerem seu negócio.</p><button type="button" class="btn primary small" @click="goToSetup('restaurante')">Preencher dados <AppIcon name="arrow-right" /></button></div>
          </li>
          <li class="welcome-guide-step">
            <span class="welcome-guide-number" aria-hidden="true">2</span>
            <div class="welcome-guide-content"><h3>Cadastre seus produtos</h3><p>Organize as categorias e adicione produtos com nome, preço, descrição e foto.</p><button type="button" class="btn small" @click="goToSetup('cardapio')">Ir para produtos <AppIcon name="arrow-right" /></button></div>
          </li>
        </ol>
        <p class="welcome-guide-tip"><AppIcon name="sparkle" /> Após cada etapa, use <strong>Salvar alterações</strong> no topo. Depois, compartilhe o cardápio pela aba Divulgar.</p>
      </section>
      <p v-if="closing" class="notice closing-notice" role="status"><AppIcon name="clock" /><span>Fechamento previsto para <strong>{{ closing.time }}</strong>, em até {{ closing.minutes }} {{ closing.minutes === 1 ? 'minuto' : 'minutos' }}. O status não muda automaticamente.</span></p>
      <nav class="tabs" aria-label="Seções do painel">
        <button :class="{ on: tab === 'cardapio' }" :aria-current="tab === 'cardapio' ? 'page' : undefined" @click="tab = 'cardapio'"><span class="panel-nav-icon"><AppIcon name="menu" /></span><span class="panel-nav-label">Cardápio<small>Produtos e categorias</small></span></button>
        <button :class="{ on: tab === 'pedidos' }" :aria-current="tab === 'pedidos' ? 'page' : undefined" @click="tab = 'pedidos'"><span class="panel-nav-icon"><AppIcon name="orders" /></span><span class="panel-nav-label">Pedidos<small>Acompanhar vendas</small></span></button>
        <button :class="{ on: tab === 'restaurante' }" :aria-current="tab === 'restaurante' ? 'page' : undefined" @click="tab = 'restaurante'"><span class="panel-nav-icon"><AppIcon name="store" /></span><span class="panel-nav-label">Restaurante<small>Dados e horários</small></span></button>
        <button :class="{ on: tab === 'divulgar' }" :aria-current="tab === 'divulgar' ? 'page' : undefined" @click="tab = 'divulgar'"><span class="panel-nav-icon"><AppIcon name="share" /></span><span class="panel-nav-label">Divulgar<small>Link e QR Code</small></span></button>
        <button :class="{ on: tab === 'conta' }" :aria-current="tab === 'conta' ? 'page' : undefined" @click="tab = 'conta'"><span class="panel-nav-icon"><AppIcon name="user" /></span><span class="panel-nav-label">Conta<small>Seu plano e acesso</small></span></button>
      </nav>

      <!-- CARDÁPIO -->
      <main v-if="tab === 'cardapio'" ref="setupSection" class="panel-body setup-section menu-editor" tabindex="-1">
        <div class="panel-section-heading"><div><span class="section-kicker">ORGANIZE SEUS SABORES</span><h2>Seu cardápio</h2><p>Organize seus produtos por categoria. Toque em um produto para editar seus detalhes.</p></div><span class="usage-pill">{{ r.products.length }} / {{ limit }} produtos</span></div>
        <div class="section-layout">
          <SectionNavigation v-model="productSection" :items="productSections" label="Seções do cardápio" eyebrow="SEU CARDÁPIO" title="Organize seus produtos" hint="Escolha uma seção para gerenciar seu cardápio." />
          <div class="section-layout-content">
          <Transition name="section-content">
          <div v-show="productSection !== 'archived'" class="section-group">
        <PhotoCredit :image="photoCreditImage" label="Fotos de produtos" />
        <p v-if="r.plan === 'free' && r.products.length > limit" class="notice">Você tem {{ r.products.length }} produtos cadastrados. O plano gratuito permite até {{ limit }}; reduza a quantidade para salvar alterações ou assine o Pro. Até {{ limit }} produtos disponíveis aparecem no cardápio público.</p>

        <p v-if="!r.categories.length" class="prod-empty">Comece criando uma categoria, como Lanches ou Bebidas. Depois, adicione seus produtos.</p>
        <Transition v-for="(c, ci) in r.categories" :key="c.id" name="section-content">
        <section v-show="productSection === 'products' || productSection === categorySection(c.id)" class="card cat-card">
          <div class="cat-head">
            <div class="cat-info">
              <label :for="`category-name-${c.id}`">Nome da categoria</label>
              <input :id="`category-name-${c.id}`" v-model="c.name" class="cat-name" maxlength="40" placeholder="Ex.: Lanches">
              <small>{{ productsOf(c.id).length }} {{ productsOf(c.id).length === 1 ? 'produto' : 'produtos' }}</small>
            </div>
            <div class="cat-actions" role="group" :aria-label="`Ações da categoria ${c.name || 'sem nome'}`">
              <button class="icon" title="Subir categoria" aria-label="Subir categoria" :disabled="ci === 0" @click="moveCategory(ci, -1)"><AppIcon name="up" /></button>
              <button class="icon" title="Descer categoria" aria-label="Descer categoria" :disabled="ci === r.categories.length - 1" @click="moveCategory(ci, 1)"><AppIcon name="down" /></button>
              <button class="icon danger" title="Excluir categoria" aria-label="Excluir categoria" @click="removeCategory(c.id)"><AppIcon name="trash" /></button>
            </div>
          </div>

          <p v-if="!productsOf(c.id).length" class="prod-empty">Esta categoria está vazia. Adicione um produto para começar.</p>
          <div v-for="p in productsOf(c.id)" :key="p.id" :class="['prod', { 'is-open': openId === p.id }]">
            <button :id="`product-toggle-${p.id}`" type="button" class="prod-row" :aria-expanded="openId === p.id" @click="openId = openId === p.id ? '' : p.id">
              <img v-if="p.image" :src="p.image" class="mini" alt="" referrerpolicy="no-referrer">
              <span v-else class="mini empty"><AppIcon name="image" /></span>
              <span class="grow prod-summary">
                <strong>{{ p.name || 'Produto sem nome' }}</strong>
                <span v-if="p.description?.trim()" class="prod-summary-description">{{ p.description }}</span>
                <span class="prod-summary-meta"><b>{{ formatBrl(p.price) }}</b><span :class="['prod-availability', { unavailable: !p.available }]">{{ p.available ? 'Disponível' : 'Indisponível' }}</span></span>
                <span v-if="!p.description?.trim() || !p.image?.trim()" class="prod-missing">
                  <span v-if="!p.description?.trim()">Sem descrição</span>
                  <span v-if="!p.image?.trim()">Sem foto</span>
                </span>
              </span>
              <span class="prod-edit-hint">{{ openId === p.id ? 'Fechar' : 'Editar' }}</span>
              <AppIcon name="chevron" :class="{ expanded: openId === p.id }" />
            </button>
            <div :inert="openId !== p.id" :aria-hidden="openId !== p.id">
              <Transition name="disclosure">
                <div v-if="openId === p.id" class="disclosure-panel">
                  <div class="disclosure-inner">
            <div class="prod-edit">
              <div class="prod-edit-heading"><span class="prod-section-icon"><AppIcon name="utensils" /></span><div><h3>Detalhes do produto</h3><p>Conte aos clientes o que torna este item especial.</p></div></div>
              <BarcodeLookup v-if="r.plan === 'pro'" @apply="(data) => { p.name = data.name; if (data.description) p.description = data.description; if (data.image) p.image = data.image }" />
              <div v-else class="barcode-upgrade">
                <span class="barcode-upgrade-icon"><AppIcon name="barcode" /></span>
                <div>
                  <strong>Preencha pelo código de barras <span class="resource-tag">PRO</span></strong>
                  <p>Leia ou digite o código e consulte dados do produto para preencher o cadastro.</p>
                  <NuxtLink to="/painel/pro" class="btn small">Conhecer o Pro <AppIcon name="arrow-right" /></NuxtLink>
                </div>
              </div>
              <section class="prod-basic" aria-label="Informações básicas">
                <div class="prod-section-heading"><span class="prod-section-icon"><AppIcon name="menu" /></span><div><h4>Informações básicas</h4><p>Apresente o produto no seu cardápio.</p></div></div>
                <div class="prod-fields">
                  <label class="prod-field-wide">Nome do produto <input :id="`product-name-${p.id}`" v-model="p.name" maxlength="80" placeholder="Ex.: Hambúrguer da casa"></label>
                  <label class="prod-field-wide">Descrição <textarea v-model="p.description" maxlength="300" rows="2" placeholder="Descreva os ingredientes ou detalhes do produto" /></label>
                  <label>Preço (R$)
                    <input :value="priceToInput(p.price)" inputmode="decimal" @change="p.price = parsePrice(($event.target as HTMLInputElement).value)">
                  </label>
                  <label>Categoria
                    <select v-model="p.categoryId" @change="changeProductCategory(p)">
                      <option v-for="cc in r.categories" :key="cc.id" :value="cc.id">{{ cc.name }}</option>
                    </select>
                  </label>
                </div>
              </section>

              <div class="prod-photo">
                <img v-if="p.image" :src="p.image" class="prod-photo-preview" alt="Foto atual do produto" referrerpolicy="no-referrer">
                <div v-else class="prod-photo-preview prod-photo-placeholder" aria-hidden="true"><AppIcon name="image" /></div>
                <div class="prod-photo-content">
                  <strong>Foto do produto <span>· opcional</span></strong>
                  <p>Adicione uma foto para apresentar melhor seu produto.</p>
                  <PhotoCredit :image="p.image" />
                  <div class="prod-photo-actions">
                    <label class="btn small prod-photo-upload" :class="{ 'is-disabled': uploading }">
                      <AppIcon name="image" /> {{ uploading ? 'Enviando…' : p.image ? 'Trocar foto' : 'Adicionar foto' }}
                      <input class="prod-photo-input" type="file" accept="image/*" :disabled="uploading" @change="pickImage($event, (u) => (p.image = u))">
                    </label>
                    <button v-if="p.image" type="button" class="btn small ghost" @click="p.image = ''">Remover foto</button>
                  </div>
                </div>
              </div>

              <section class="prod-inventory" aria-label="Disponibilidade e estoque">
                <div class="prod-section-heading"><span class="prod-section-icon"><AppIcon name="cart" /></span><div><h4>Disponibilidade e estoque</h4><p>Controle quando este produto pode ser pedido.</p></div></div>
                <label class="prod-available"><input v-model="p.available" type="checkbox"><span><strong>Disponível para pedidos</strong><small>Desmarque quando este produto não puder ser pedido.</small></span></label>

                <label class="prod-stock">Estoque disponível
                  <input type="number" min="0" max="1000000" step="1" :value="p.stockUnlimited ? '' : (p.stock ?? '')" placeholder="Ilimitado" @change="setStock(p, $event)">
                  <small class="muted">Deixe vazio para estoque ilimitado. Pedidos reduzem a quantidade e cancelamentos devolvem os itens.</small>
                </label>
              </section>

              <fieldset v-if="r.plan === 'pro'" class="prod-extras">
                <legend>Adicionais opcionais · Pro</legend>
                <p>O cliente escolhe os adicionais no carrinho; eles se aplicam a cada unidade do item.</p>
                <div v-for="extra in p.extras || []" :key="extra.id" class="prod-extra">
                  <label>Nome do adicional <input v-model="extra.name" maxlength="60"></label>
                  <label>Preço (R$) <input :value="priceToInput(extra.price)" inputmode="decimal" @change="extra.price = parsePrice(($event.target as HTMLInputElement).value)"></label>
                  <button type="button" class="btn small danger" @click="p.extras = (p.extras || []).filter((item) => item.id !== extra.id)">Remover adicional</button>
                </div>
                <button type="button" class="btn small" @click="addExtra(p)"><AppIcon name="plus" /> Adicionar adicional</button>
              </fieldset>

              <div class="prod-edit-footer">
                <p>Para guardar suas alterações, use <strong>Salvar alterações</strong> no topo da página.</p>
                <div class="prod-edit-actions">
                  <button type="button" class="btn small danger" @click="removeProduct(p.id)"><AppIcon name="trash" /> Arquivar produto</button>
                  <button type="button" class="btn small" @click="closeProduct(p.id)">Concluir edição</button>
                </div>
              </div>
            </div>
                  </div>
                </div>
              </Transition>
            </div>
          </div>

          <div class="cat-add-product">
            <button class="btn small" :disabled="r.products.length >= limit" @click="addProduct(c.id)"><AppIcon name="plus" /> Adicionar produto</button>
            <p v-if="r.products.length >= limit">Limite de {{ limit }} produtos atingido no seu plano.</p>
          </div>
        </section>
        </Transition>

        <button class="btn" @click="addCategory"><AppIcon name="plus" /> Nova categoria</button>
          </div>
          </Transition>
          <Transition name="section-content">
        <section v-show="productSection === 'archived'" class="card archived-products">
          <div class="archived-heading">
            <div><h3>Produtos arquivados</h3><p>Itens arquivados não aparecem no cardápio. O estoque continua sendo ajustado em cancelamentos.</p></div>
            <span>{{ r.archivedProducts?.length || 0 }} {{ r.archivedProducts?.length === 1 ? 'produto' : 'produtos' }}</span>
          </div>
          <p v-if="r.archivedProducts?.length" class="archived-save-hint">Ao restaurar, salve as alterações no topo da página.</p>
          <PhotoCredit :image="archivedPhotoCreditImage" label="Fotos de produtos" />
          <p v-if="!r.archivedProducts?.length" class="prod-empty">Nenhum produto arquivado.</p>
          <section v-for="group in archivedGroups" :key="group.id" class="archived-group">
            <div class="archived-group-heading"><h4>{{ group.name }}</h4><span>{{ group.products.length }} {{ group.products.length === 1 ? 'item' : 'itens' }}</span></div>
            <p v-if="group.removed" class="archived-category-hint">
              {{ r.categories.length ? `Ao restaurar, os itens irão para ${r.categories[0].name.trim() || 'a primeira categoria'}.` : 'Crie uma categoria antes de restaurar estes itens.' }}
            </p>
            <ul class="archived-list">
              <li v-for="product in group.products" :key="product.id" class="archived-item">
                <img v-if="product.image" :src="product.image" class="archived-image" alt="" referrerpolicy="no-referrer">
                <span v-else class="archived-image archived-image-empty" aria-hidden="true"><AppIcon name="image" /></span>
                <div class="archived-info">
                  <strong>{{ product.name || 'Produto sem nome' }}</strong>
                  <span>{{ formatBrl(product.price) }} · {{ product.stockUnlimited || product.stock === undefined ? 'Estoque ilimitado' : `${product.stock} em estoque` }}</span>
                </div>
                <button type="button" class="btn small" :aria-label="`Restaurar ${product.name || 'produto sem nome'}`" @click="restoreProduct(product)"><AppIcon name="plus" /> Restaurar</button>
              </li>
            </ul>
          </section>
        </section>
          </Transition>
          </div>
        </div>
      </main>

      <OrdersPanel v-else-if="tab === 'pedidos'" :refresh="ordersRefresh" :pro="r.plan === 'pro'" />

      <!-- RESTAURANTE -->
      <main v-else-if="tab === 'restaurante'" ref="setupSection" class="panel-body setup-section" tabindex="-1">
        <div class="panel-section-heading"><div><span class="section-kicker">TUDO SOBRE VOCÊ</span><h2>Seu restaurante</h2><p>Organize as informações que seus clientes precisam conhecer.</p></div></div>

        <div class="section-layout">
          <SectionNavigation :model-value="restaurantSection" :items="restaurantSections" label="Seções do restaurante" eyebrow="SEU RESTAURANTE" title="Configurações" hint="Escolha uma seção para editar seus dados." @update:model-value="selectRestaurantSection" />
          <div class="section-layout-content section-group">
          <Transition name="section-content">
        <CouponManager v-if="couponsVisited" v-show="restaurantSection === 'coupons'" />
          </Transition>
          <Transition name="section-content">
        <section v-show="restaurantSection === 'identity'" class="card restaurant-section">
          <div class="restaurant-heading"><span class="restaurant-icon"><AppIcon name="store" /></span><div><h3>Identidade do restaurante</h3><p>Apresente seu negócio no cardápio.</p></div></div>
          <div class="restaurant-logo">
            <img v-if="r.logo" :src="r.logo" class="restaurant-logo-preview" alt="Logo atual do restaurante">
            <div v-else class="restaurant-logo-preview restaurant-logo-placeholder" aria-hidden="true"><AppIcon name="image" /></div>
            <div class="restaurant-logo-content">
              <strong>Logo do restaurante</strong>
              <p>Adicione uma imagem para identificar seu cardápio.</p>
              <div class="restaurant-logo-actions">
                <label class="btn small restaurant-logo-upload" :class="{ 'is-disabled': uploading }">
                  <AppIcon name="image" /> {{ uploading ? 'Enviando…' : r.logo ? 'Trocar logo' : 'Adicionar logo' }}
                  <input class="restaurant-logo-input" type="file" accept="image/*" :disabled="uploading" @change="pickImage($event, (u) => (r!.logo = u))">
                </label>
                <button v-if="r.logo" type="button" class="btn small ghost" @click="r.logo = ''">Remover logo</button>
              </div>
            </div>
          </div>
          <div class="restaurant-fields">
            <label class="restaurant-field-wide">Nome do restaurante <input v-model="r.name" maxlength="80"></label>
            <label class="restaurant-field-wide">Descrição <span class="restaurant-optional">· opcional</span><textarea v-model="r.description" maxlength="240" rows="2" placeholder="Ex.: Pizzas artesanais desde 1998" /></label>
          </div>
        </section>

          </Transition>
          <Transition name="section-content">
        <section v-show="restaurantSection === 'contact'" class="card restaurant-section">
          <div class="restaurant-heading"><span class="restaurant-icon"><AppIcon name="clock" /></span><div><h3>Contato e funcionamento</h3><p>Ajude os clientes a encontrar e entrar em contato com seu restaurante.</p></div></div>
          <div class="restaurant-fields">
            <label>WhatsApp do restaurante
              <input v-model="r.whatsapp" inputmode="tel" placeholder="(34) 99999-0000">
              <small>Informe o DDD e número para receber mensagens dos clientes sobre pedidos.</small>
            </label>
            <label>Horário de funcionamento <input v-model="r.hours" maxlength="120" placeholder="Ter a dom, 18h às 23h"></label>
            <label class="restaurant-field-wide">Endereço <input v-model="r.address" maxlength="160" placeholder="Rua, número, bairro"></label>
          </div>
          <fieldset v-if="r.closingTimes" class="closing-schedule">
            <legend>Previsão de fechamento por dia <span class="restaurant-optional">· opcional</span></legend>
            <p>Informe o horário de Brasília no dia em que a loja fecha. Para fechar após a meia-noite, use o dia seguinte. Deixe em branco os dias sem aviso.</p>
            <div class="closing-schedule-grid">
              <div v-for="(day, index) in CLOSING_DAYS" :key="day" class="closing-schedule-day">
                <label>{{ day }} <input v-model="r.closingTimes[index]" type="time"></label>
                <button v-if="r.closingTimes[index]" type="button" class="closing-clear" :aria-label="`Limpar fechamento de ${day}`" @click="r.closingTimes[index] = ''">Limpar</button>
              </div>
            </div>
            <p>Os avisos aparecem nos 10 minutos anteriores após salvar. Eles não alteram o status da loja.</p>
          </fieldset>
          <label class="restaurant-open"><input v-model="r.open" type="checkbox"><span><strong>Restaurante aberto agora</strong><small>O status aparece no cardápio. Mesmo fechado, você pode receber pedidos para responder depois.</small></span></label>
        </section>

          </Transition>
          <Transition name="section-content">
        <section v-show="restaurantSection === 'payments'" class="card restaurant-section">
          <div class="restaurant-heading"><span class="restaurant-icon"><AppIcon name="orders" /></span><div><h3>Pedidos e pagamento</h3><p>Defina as condições para receber seus pedidos.</p></div></div>
          <div class="restaurant-fields">
            <label class="restaurant-field-wide">Chave Pix <span class="restaurant-optional">· opcional</span>
              <input v-model="r.pixKey" maxlength="140" placeholder="E-mail, telefone, CPF/CNPJ ou chave aleatória">
              <small>A chave fica visível aos clientes. Confira os pagamentos no seu banco; a confirmação é manual.</small>
            </label>
            <label>Taxa de entrega (R$)
              <input :value="priceToInput(r.deliveryFee)" inputmode="decimal" @change="r.deliveryFee = parsePrice(($event.target as HTMLInputElement).value)">
            </label>
            <label>Pedido mínimo (R$)
              <input :value="priceToInput(r.minimumOrder)" inputmode="decimal" @change="r.minimumOrder = parsePrice(($event.target as HTMLInputElement).value)">
            </label>
          </div>
          <fieldset class="restaurant-payments">
            <legend>Formas de pagamento aceitas</legend>
            <p>Selecione o que seus clientes poderão escolher. Todos os pagamentos são confirmados manualmente.</p>
            <div class="restaurant-payment-options">
              <label v-for="option in PAYMENT_OPTIONS" :key="option.id" :class="{ selected: r.paymentMethods?.includes(option.id) }">
                <input v-model="r.paymentMethods" type="checkbox" :value="option.id">
                <AppIcon :name="option.icon" />
                <span>{{ option.label }}</span>
              </label>
            </div>
            <small>Para aceitar Pix, informe uma chave acima. Escolha pelo menos uma opção e salve as alterações.</small>
          </fieldset>
        </section>

          </Transition>
          <Transition name="section-content">
        <section v-show="restaurantSection === 'address'" class="card restaurant-section">
          <div class="restaurant-heading"><span class="restaurant-icon"><AppIcon name="link" /></span><div><h3>Endereço do cardápio</h3><p>Este é o caminho usado para acessar seu cardápio.</p></div></div>
          <div class="restaurant-slug">
            <label for="restaurant-slug">Link do cardápio</label>
            <div class="slug"><span class="muted">/</span><input id="restaurant-slug" v-model="r.slug" maxlength="40" aria-describedby="restaurant-slug-help"></div>
            <small id="restaurant-slug-help">Use letras, números e hífen. Ao mudar, o link antigo e os links de acompanhamento antigos deixam de funcionar.</small>
          </div>
        </section>
          </Transition>

        <p v-if="restaurantSection !== 'coupons'" class="restaurant-save-hint">Para guardar suas alterações, use <strong>Salvar alterações</strong> no topo da página.</p>
          </div>
        </div>
      </main>

      <!-- CONTA -->
      <main v-else-if="tab === 'conta'" class="panel-body account-panel">
        <div class="panel-section-heading">
          <div><span class="section-kicker">SEUS DADOS E ASSINATURA</span><h2>Minha conta</h2><p>Confira seu plano e acesse as configurações do Cardavo.</p></div>
        </div>

        <section class="account-grid">
          <article class="card account-plan" :class="{ pro: r.plan === 'pro' }">
            <div class="account-plan-head">
              <div>
                <span class="section-kicker">PLANO ATUAL</span>
                <h3>{{ r.plan === 'pro' ? 'Pro' : 'Grátis' }}</h3>
              </div>
              <span class="account-status">{{ r.plan === 'pro' ? 'Ativo' : 'Limitado' }}</span>
            </div>
            <p v-if="r.plan === 'pro'">Seu plano inclui até {{ limit }} produtos e todas as configurações do painel.</p>
            <p v-else>Seu plano inclui até {{ limit }} produtos no cardápio público.</p>
            <div class="account-plan-price">
              <strong>{{ r.plan === 'pro' ? 'Pro ativo' : 'R$ 0,00' }}</strong>
              <span>{{ r.plan === 'pro' ? 'Consulte o valor contratado no Mercado Pago.' : '/ enquanto gratuito' }}</span>
            </div>
            <button v-if="r.plan === 'free'" class="btn primary block" @click="openProPage">Conhecer o plano Pro</button>
            <NuxtLink v-else to="/painel/checkout" class="btn block">Ver ou atualizar plano</NuxtLink>
          </article>

          <article class="card account-usage">
            <span class="section-kicker">USO DO CARDÁPIO</span>
            <h3>Produtos cadastrados</h3>
            <div class="account-usage-number">
              <strong>{{ r.products.length }}</strong>
              <span>de {{ limit }} disponíveis</span>
            </div>
            <div class="account-progress" role="progressbar" :aria-valuenow="Math.min(r.products.length, limit)" :aria-valuemin="0" :aria-valuemax="limit" :aria-valuetext="`${r.products.length} produtos cadastrados; limite de ${limit}`">
              <span :style="{ width: `${Math.min(100, (r.products.length / limit) * 100)}%` }" />
            </div>
            <p v-if="r.plan === 'free' && r.products.length > limit" class="muted">
              Você tem {{ r.products.length }} produtos cadastrados. Reduza para {{ limit }} para salvar alterações ou assine o Pro.
            </p>
            <p v-else-if="r.products.length >= limit" class="muted">Você atingiu o limite de produtos do seu plano.</p>
            <p v-else class="muted">
              {{ r.plan === 'pro' ? 'Todos os produtos disponíveis podem aparecer no cardápio.' : 'Você ainda pode cadastrar mais produtos no plano atual.' }}
            </p>
          </article>
        </section>

        <section class="account-grid">
          <article class="card account-info">
            <span class="section-kicker">INFORMAÇÕES DA CONTA</span>
            <dl>
              <div><dt>E-mail</dt><dd>{{ accountEmail || 'Não informado' }}</dd></div>
              <div><dt>Restaurante</dt><dd>{{ r.name }}</dd></div>
              <div><dt>Link público</dt><dd><a :href="`/${r.slug}`" target="_blank" rel="noopener">/{{ r.slug }}</a></dd></div>
              <div><dt>Status do restaurante</dt><dd>{{ r.open ? 'Aberto' : 'Fechado' }}</dd></div>
            </dl>
          </article>

          <article class="card account-shortcuts">
            <span class="section-kicker">ATALHOS</span>
            <h3>Configurações</h3>
            <button class="account-link" @click="tab = 'restaurante'"><span>Restaurante</span><small>Dados, endereço, Pix e horário</small><AppIcon name="arrow-right" /></button>
            <button class="account-link" @click="tab = 'cardapio'"><span>Cardápio</span><small>Produtos, categorias e preços</small><AppIcon name="arrow-right" /></button>
            <button class="account-link" @click="tab = 'divulgar'"><span>Divulgação</span><small>Link público e QR Code</small><AppIcon name="arrow-right" /></button>
          </article>
        </section>
      </main>

      <!-- DIVULGAR -->
      <main v-else class="panel-body">
        <div class="panel-section-heading"><div><span class="section-kicker">COMPARTILHE SEUS SABORES</span><h2>Divulgue seu cardápio</h2><p>Escolha como compartilhar seu cardápio com os clientes.</p></div></div>
        <p v-if="dirty" class="notice">Salve as alterações antes de compartilhar um link atualizado ou QR Code.</p>
        <div class="share-grid">
          <section class="card share-card">
            <div class="share-heading">
              <span class="share-icon"><AppIcon name="link" /></span>
              <div><h3>Link do cardápio</h3><p>Compartilhe seu endereço nas redes sociais ou por mensagem.</p></div>
            </div>
            <div class="share-card-content">
              <label>Seu link público
                <input :value="publicUrl" readonly @focus="($event.target as HTMLInputElement).select()">
              </label>
              <div class="share-tip"><strong>Uma dica para começar</strong><p>Adicione o link à bio das redes sociais ou envie diretamente aos seus clientes.</p></div>
            </div>
            <div class="share-actions">
              <button type="button" class="btn primary" @click="copyLink"><AppIcon name="link" /> Copiar link</button>
              <a class="btn" :href="`/${r.slug}`" target="_blank" rel="noopener" aria-label="Abrir cardápio em nova aba"><AppIcon name="external" /> Abrir cardápio</a>
            </div>
          </section>

          <section class="card share-card">
            <div class="share-heading">
              <span class="share-icon"><AppIcon name="qr" /></span>
              <div><h3>QR Code do cardápio</h3><p>Seus clientes podem escanear o código para abrir o cardápio.</p></div>
            </div>
            <div class="share-card-content share-qr-content">
              <div class="share-qr-preview">
                <canvas ref="qrCanvas" class="qr" role="img" aria-label="QR Code para acessar o cardápio" />
              </div>
              <p>Ideal para imprimir e colocar nas mesas, no balcão ou nas embalagens.</p>
            </div>
            <div class="share-actions">
              <button type="button" class="btn primary" @click="downloadQr"><AppIcon name="download" /> Baixar QR Code (PNG)</button>
            </div>
          </section>
        </div>
      </main>
    </template>
  </div>
</template>
