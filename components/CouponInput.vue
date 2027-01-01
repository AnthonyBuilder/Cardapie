<script setup lang="ts">
const props = defineProps<{ slug: string; coupon: { code: string; amount: number } | null; disabled?: boolean }>()
const emit = defineEmits<{
  'update:coupon': [coupon: { code: string; amount: number } | null]
  busy: [busy: boolean]
}>()
const code = ref('')
const loading = ref(false)
const error = ref('')
let active = true

async function apply() {
  if (loading.value || props.disabled) return
  error.value = ''
  loading.value = true
  emit('busy', true)
  try {
    const coupon = await $fetch<{ code: string; amount: number }>(`/api/public/${encodeURIComponent(props.slug)}/coupons/validate`, {
      method: 'POST', body: { code: code.value },
    })
    if (!active) return
    code.value = coupon.code
    emit('update:coupon', coupon)
  } catch (e: unknown) {
    if (!active) return
    emit('update:coupon', null)
    const data = typeof e === 'object' && e && 'data' in e ? e.data : null
    error.value = typeof data === 'object' && data && 'statusMessage' in data && typeof data.statusMessage === 'string'
      ? data.statusMessage : 'Não foi possível consultar o cupom.'
  } finally {
    loading.value = false
    if (active) emit('busy', false)
  }
}

function change() {
  error.value = ''
  emit('update:coupon', null)
}
onBeforeUnmount(() => {
  active = false
  if (loading.value) emit('busy', false)
})
</script>

<template>
  <div class="coupon-input">
    <label>Cupom de desconto <input v-model.trim="code" maxlength="16" autocomplete="off" placeholder="Digite o código" :disabled="loading || disabled" @input="change"></label>
    <button type="button" class="btn small" :disabled="loading || disabled" @click="apply">{{ loading ? 'Consultando…' : 'Aplicar cupom' }}</button>
    <p v-if="coupon" role="status">Cupom aplicado. A disponibilidade será confirmada ao enviar o pedido.</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.coupon-input { display: grid; justify-items: start; gap: 8px; }
.coupon-input label { width: 100%; margin: 0; }
.coupon-input p { margin: 0; font-size: .78rem; line-height: 1.5; }
</style>
