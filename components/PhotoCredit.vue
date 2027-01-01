<script setup lang="ts">
import { isOpenFoodFactsImage } from '../utils/openFoodFacts'

defineProps<{ image?: string; label?: string }>()
</script>

<template>
  <span v-if="isOpenFoodFactsImage(image)" class="photo-credit">
    {{ label || 'Foto' }}: <a href="https://world.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">Open Food Facts</a> ·
    <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>
  </span>
</template>

<style scoped>
.photo-credit { display: block; color: #66565a; font-size: .7rem; font-weight: 400; line-height: 1.4; }
.photo-credit a { color: #923d49; text-decoration: underline; }
</style>
