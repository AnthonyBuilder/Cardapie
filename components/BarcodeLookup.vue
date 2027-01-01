<script setup lang="ts">
import type { IScannerControls } from '@zxing/browser'

interface BarcodeProduct { name: string; description: string; image: string }

const emit = defineEmits<{ apply: [product: BarcodeProduct] }>()
const code = ref('')
const result = ref<BarcodeProduct | null>(null)
const useImage = ref(true)
const imageError = ref(false)
const loading = ref(false)
const scanning = ref(false)
const error = ref('')
const video = ref<HTMLVideoElement | null>(null)
let stream: MediaStream | null = null
let controls: IScannerControls | null = null
let scanId = 0

function stopCamera() {
  scanId++
  controls?.stop()
  controls = null
  stream?.getTracks().forEach((track) => track.stop())
  stream = null
  scanning.value = false
}

async function startCamera() {
  if (scanning.value) return
  error.value = ''
  result.value = null
  if (!navigator.mediaDevices?.getUserMedia) {
    error.value = 'Câmera indisponível. Use HTTPS ou digite o código manualmente.'
    return
  }
  scanning.value = true
  const current = ++scanId
  try {
    const { BrowserMultiFormatReader } = await import('@zxing/browser')
    if (current !== scanId) return
    const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    if (current !== scanId) {
      media.getTracks().forEach((track) => track.stop())
      return
    }
    stream = media
    await nextTick()
    if (!video.value || current !== scanId) {
      media.getTracks().forEach((track) => track.stop())
      return
    }
    const reader = new BrowserMultiFormatReader()
    const scanner = await reader.decodeFromStream(media, video.value, (detected, _error, activeControls) => {
      if (!detected || current !== scanId) return
      const value = detected.getText()
      if (!/^(?:\d{8}|\d{12,14})$/.test(value)) return
      code.value = value
      activeControls.stop()
      stopCamera()
    })
    if (current !== scanId) scanner.stop()
    else controls = scanner
  } catch {
    if (current !== scanId) return
    stopCamera()
    error.value = 'Não foi possível acessar a câmera. Verifique a permissão ou digite o código manualmente.'
  }
}

async function lookup() {
  if (loading.value) return
  stopCamera()
  error.value = ''
  result.value = null
  useImage.value = true
  imageError.value = false
  if (!/^(?:\d{8}|\d{12,14})$/.test(code.value)) {
    error.value = 'Informe um código de barras com 8, 12, 13 ou 14 dígitos.'
    return
  }
  loading.value = true
  try {
    result.value = await $fetch<BarcodeProduct>('/api/products/barcode', {
      method: 'POST', body: { code: code.value },
    })
  } catch (e: unknown) {
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage : 'Não foi possível consultar o produto. Tente novamente.'
  } finally {
    loading.value = false
  }
}

onBeforeUnmount(stopCamera)
</script>

<template>
  <div class="barcode-lookup">
    <div>
      <strong>Preencher pelo código de barras</strong>
      <p>Leia com a câmera ou digite o código. Ao consultar, ele será enviado ao <a href="https://world.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">Open Food Facts</a>.</p>
    </div>
    <div class="barcode-fields">
      <label>Código de barras
        <input v-model.trim="code" type="text" inputmode="numeric" maxlength="14" placeholder="Digite os números" :disabled="loading" @input="result = null">
      </label>
      <button type="button" class="btn small" :disabled="loading" @click="scanning ? stopCamera() : startCamera()">
        {{ scanning ? 'Fechar câmera' : 'Ler com câmera' }}
      </button>
      <button type="button" class="btn small primary" :disabled="loading" @click="lookup">{{ loading ? 'Consultando…' : 'Consultar código' }}</button>
    </div>
    <div v-if="scanning" class="barcode-camera">
      <video ref="video" autoplay muted playsinline aria-label="Câmera para leitura do código de barras" />
      <p>Aponte a câmera para o código de barras.</p>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div v-if="result" class="barcode-result" role="status">
      <strong>{{ result.name }}</strong>
      <span v-if="result.description">{{ result.description }}</span>
      <template v-if="result.image && !imageError">
        <img :src="result.image" alt="Foto encontrada no Open Food Facts" class="barcode-result-image" referrerpolicy="no-referrer" @error="imageError = true">
        <PhotoCredit :image="result.image" />
        <label class="barcode-use-image"><input v-model="useImage" type="checkbox"> Usar foto encontrada</label>
        <p>Se selecionada, a foto substituirá a atual. Verifique também os direitos sobre a embalagem antes de publicar.</p>
      </template>
      <p v-else-if="imageError" class="error">Não foi possível carregar a foto encontrada. A foto atual será mantida.</p>
      <p>Revise os dados: o nome e a descrição encontrada substituirão os atuais. O preço não será alterado.</p>
      <button type="button" class="btn small" @click="emit('apply', { ...result, image: useImage && !imageError ? result.image : '' }); result = null">Usar dados encontrados</button>
    </div>
    <small>Dados colaborativos do <a href="https://world.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, disponíveis sob a <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>. Confira as informações antes de salvar.</small>
  </div>
</template>

<style scoped>
.barcode-lookup { display: grid; gap: 12px; padding: 16px; border: 1px solid #f0e2e0; border-radius: 12px; background: #fff; }
.barcode-lookup strong { font-size: .85rem; }
.barcode-lookup p, .barcode-lookup small { margin: 4px 0 0; color: #806f71; font-size: .75rem; line-height: 1.5; }
.barcode-lookup a { color: #a43e45; }
.barcode-fields { display: flex; align-items: end; flex-wrap: wrap; gap: 8px; }
.barcode-fields label { flex: 1 1 180px; margin: 0; font-size: .76rem; }
.barcode-camera { max-width: 420px; }
.barcode-camera video { display: block; width: 100%; max-height: 280px; border-radius: 10px; background: #211b1c; object-fit: cover; }
.barcode-result { display: grid; justify-items: start; gap: 6px; padding: 12px; border-radius: 9px; background: #f7fbf7; }
.barcode-result span { color: #67575a; font-size: .78rem; }
.barcode-result-image { width: 96px; height: 96px; border-radius: 8px; object-fit: contain; background: #fff; }
.barcode-use-image { display: flex; align-items: center; gap: 8px; margin: 4px 0 0; }
.barcode-use-image input { margin: 0; }
.barcode-lookup .error { color: var(--danger); }
@media (max-width: 480px) { .barcode-fields .btn { flex: 1 1 auto; } }
</style>
