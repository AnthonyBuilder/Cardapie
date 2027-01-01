<script setup lang="ts">
import { SITE_ORIGIN } from '../../../utils/site'

definePageMeta({ key: (route) => route.path })

const route = useRoute()
const slug = String(route.params.slug)
const id = String(route.params.id)

const { data: restaurant, error } = await useFetch(`/api/public/${slug}`)
if (error.value) {
  throw createError({ statusCode: error.value.statusCode || 500, statusMessage: error.value.statusMessage || 'Não foi possível carregar o cardápio.', fatal: true })
}
if (!restaurant.value) throw createError({ statusCode: 404, statusMessage: 'Cardápio não encontrado.', fatal: true })

const product = restaurant.value.products.find((item) => item.id === id)
if (!product) throw createError({ statusCode: 404, statusMessage: 'Produto não encontrado.', fatal: true })

const category = restaurant.value.categories.find((item) => item.id === product.categoryId)
const { items, qtyOf, add, dec } = useCart(slug)
const cartCount = computed(() => {
  const availableIds = new Set(restaurant.value!.products.filter((item) => item.available).map((item) => item.id))
  return items.value.reduce((sum, item) => sum + (availableIds.has(item.productId) ? item.qty : 0), 0)
})

useHead({
  title: `${product.name} — ${restaurant.value.name}`,
  link: [{ rel: 'canonical', href: `${SITE_ORIGIN}/produto/${encodeURIComponent(slug)}/${encodeURIComponent(id)}` }],
  meta: [
    { name: 'description', content: product.description || `${product.name} no cardápio de ${restaurant.value.name}.` },
    { name: 'theme-color', content: restaurant.value.color },
  ],
})
</script>

<template>
  <div class="product-page" :style="{ '--brand': restaurant.color }">
    <header class="product-page-header">
      <NuxtLink class="product-back" :to="`/${restaurant.slug}`"><AppIcon name="arrow-left" /> Voltar ao cardápio</NuxtLink>
      <span class="product-restaurant">{{ restaurant.name }}</span>
    </header>

    <main class="product-detail">
      <div class="product-detail-image">
        <img v-if="product.image" :src="product.image" :alt="product.name" referrerpolicy="no-referrer">
        <div v-else class="product-image-placeholder"><AppIcon name="image" /><span>Imagem não disponível</span></div>
      </div>
      <div class="product-detail-content">
        <span class="product-detail-category">{{ category?.name || 'CARDÁPIO' }}</span>
        <h1>{{ product.name }}</h1>
        <PhotoCredit :image="product.image" />
        <p v-if="product.description" class="product-detail-description">{{ product.description }}</p>
        <p v-else class="product-detail-description">Confira este item no cardápio de {{ restaurant.name }}.</p>
        <strong class="product-detail-price">{{ formatBrl(product.price) }}</strong>

        <div class="product-detail-actions">
          <span v-if="!product.available" class="badge off">Indisponível no momento</span>
          <template v-else>
            <button v-if="qtyOf(product.id) === 0" class="btn primary" @click="add(product.id)"><AppIcon name="plus" /> Adicionar ao pedido</button>
            <div v-else class="detail-quantity">
              <span>No seu pedido</span>
              <div class="stepper">
                <button aria-label="Diminuir quantidade" @click="dec(product.id)">−</button>
                <span aria-live="polite">{{ qtyOf(product.id) }}</span>
                <button aria-label="Aumentar quantidade" @click="add(product.id)">+</button>
              </div>
            </div>
          </template>
        </div>
        <NuxtLink v-if="cartCount > 0" class="product-return-link" :to="`/${restaurant.slug}`">
          Voltar ao cardápio · {{ cartCount }} {{ cartCount === 1 ? 'item no pedido' : 'itens no pedido' }} <AppIcon name="arrow-right" />
        </NuxtLink>
      </div>
    </main>
  </div>
</template>
