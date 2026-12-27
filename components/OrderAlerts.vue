<script setup lang="ts">
const emit = defineEmits<{ 'new-orders': [] }>()
const soundEnabled = ref(false)
const stopped = ref(false)
const message = ref('Alertas ativos enquanto este painel estiver aberto.')
let timer: ReturnType<typeof setInterval> | undefined
let audio: AudioContext | undefined
let checking = false
let initialized = false
let latest = 0
let latestIds = new Set<string>()

async function enableSound() {
  try {
    audio ||= new AudioContext()
    await audio.resume()
    soundEnabled.value = true
    message.value = 'Som ativado. Mantenha o painel aberto para receber alertas.'
  } catch {
    soundEnabled.value = false
    message.value = 'Não foi possível ativar o som neste navegador.'
  }
}

function playSound() {
  if (!audio || !soundEnabled.value) return
  if (audio.state !== 'running') {
    soundEnabled.value = false
    message.value += ' Ative o som novamente para ouvir os próximos pedidos.'
    return
  }
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.frequency.value = 660
  gain.gain.setValueAtTime(0.08, audio.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.4)
  oscillator.connect(gain)
  gain.connect(audio.destination)
  oscillator.start()
  oscillator.stop(audio.currentTime + 0.4)
}

async function check() {
  if (checking) return
  checking = true
  try {
    const data = await $fetch<{ orders: { id: string; createdAt: number }[] }>('/api/orders/alerts')
    const newOrders = initialized && data.orders.some((order) =>
      order.createdAt > latest || (order.createdAt === latest && !latestIds.has(order.id)))
    const nextLatest = Math.max(latest, ...data.orders.map((order) => order.createdAt))
    if (nextLatest > latest) latestIds = new Set()
    for (const order of data.orders) if (order.createdAt === nextLatest) latestIds.add(order.id)
    latest = nextLatest
    initialized = true
    if (newOrders) {
      message.value = 'Novo pedido recebido! Abra a seção Pedidos para conferir.'
      emit('new-orders')
      try { playSound() } catch { message.value += ' Não foi possível reproduzir o som.' }
    } else if (message.value.startsWith('Não foi possível atualizar')) {
      message.value = 'Alertas de pedidos restabelecidos.'
    }
  } catch (error: unknown) {
    const status = typeof error === 'object' && error && 'statusCode' in error ? error.statusCode : undefined
    if (status === 403 || status === 401) {
      if (timer) clearInterval(timer)
      soundEnabled.value = false
      stopped.value = true
      message.value = status === 403 ? 'Alertas disponíveis no plano Pro. Atualize o painel para verificar seu plano.' : 'Sessão encerrada. Entre novamente para receber alertas.'
    } else {
      message.value = 'Não foi possível atualizar os alertas. Tentaremos novamente em instantes.'
    }
  } finally {
    checking = false
  }
}

onMounted(() => {
  void check()
  timer = setInterval(() => { void check() }, 15000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (audio) void audio.close()
})
</script>

<template>
  <div class="notice pad" role="status">
    {{ message }}
    <button v-if="!soundEnabled && !stopped" type="button" class="btn small" @click="enableSound">Ativar som dos pedidos</button>
  </div>
</template>
