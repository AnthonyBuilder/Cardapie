<script setup lang="ts">
const props = defineProps<{ error: { statusCode?: number; statusMessage?: string; message?: string } }>()
const is404 = computed(() => props.error?.statusCode === 404)
const isProduct404 = computed(() => is404.value && props.error?.statusMessage === 'Produto não encontrado.')
useHead({ title: is404.value ? 'Página não encontrada' : 'Algo deu errado' })
</script>

<template>
  <main class="center-page">
    <div class="card narrow">
      <span class="error-mark" aria-hidden="true"><AppIcon name="sparkle" /></span>
      <span class="section-kicker">{{ is404 ? 'PÁGINA NÃO ENCONTRADA' : 'OPS, ALGO ACONTECEU' }}</span>
      <h1>{{ isProduct404 ? 'Produto não encontrado' : is404 ? 'Cardápio não encontrado' : 'Algo deu errado' }}</h1>
      <p class="muted">
        {{ isProduct404 ? 'Este item não está disponível neste cardápio.' : is404 ? 'Confira o link ou peça o endereço atualizado ao restaurante.' : (error?.statusMessage || error?.message || 'Tente novamente em instantes.') }}
      </p>
      <button class="btn primary" @click="clearError({ redirect: '/' })">Ir para o início</button>
    </div>
  </main>
</template>
