<script setup lang="ts">
const emit = defineEmits<{ 'new-orders': []; 'open-orders': [] }>()
const soundEnabled = ref(false)
const stopped = ref(false)
const showNewOrder = ref(false)
const soundError = ref('')
const connectionError = ref('')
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
    if (audio.state !== 'running') throw new Error('Áudio indisponível')
    soundEnabled.value = true
    soundError.value = ''
  } catch {
    soundEnabled.value = false
    soundError.value = 'Não foi possível ativar o som neste navegador.'
  }
}

function playSound() {
  if (!audio || !soundEnabled.value) return
  if (audio.state !== 'running') {
    soundEnabled.value = false
    soundError.value = 'O som foi interrompido. Ative novamente para ouvir os próximos pedidos.'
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
    connectionError.value = ''
    if (newOrders) {
      showNewOrder.value = true
      emit('new-orders')
      try { playSound() } catch {
        soundEnabled.value = false
        soundError.value = 'Não foi possível reproduzir o som. Tente ativá-lo novamente.'
      }
    }
  } catch (error: unknown) {
    const status = typeof error === 'object' && error && 'statusCode' in error ? error.statusCode : undefined
    if (status === 403 || status === 401) {
      if (timer) clearInterval(timer)
      soundEnabled.value = false
      stopped.value = true
      connectionError.value = status === 403 ? 'Alertas disponíveis no plano Pro. Atualize o painel para verificar seu plano.' : 'Sessão encerrada. Entre novamente para receber alertas.'
    } else {
      connectionError.value = 'Não foi possível atualizar os alertas. Tentaremos novamente em instantes.'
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
  <div v-if="!soundEnabled || soundError || connectionError" class="sound-notice" role="status">
    <div>
      <strong>{{ soundError || connectionError ? 'Atenção aos alertas' : 'Não perca novos pedidos' }}</strong>
      <p v-if="connectionError">{{ connectionError }}</p>
      <p v-if="soundError">{{ soundError }}</p>
      <p v-if="!soundError && !connectionError">Ative o som para ouvir os avisos enquanto o painel estiver aberto.</p>
    </div>
    <button v-if="!soundEnabled && !stopped" type="button" class="btn primary sound-button" @click="enableSound">
      <AppIcon name="orders" /> Ativar som dos pedidos
    </button>
  </div>
  <aside v-if="showNewOrder" class="order-alert">
    <div role="status"><strong>Novo pedido recebido!</strong><p>Confira os detalhes no painel de pedidos.</p></div>
    <div class="order-alert-actions">
      <button type="button" class="btn small primary" @click="showNewOrder = false; emit('open-orders')">Ver pedidos</button>
      <button type="button" class="btn small" @click="showNewOrder = false">Fechar</button>
    </div>
  </aside>
</template>

<style scoped>
.sound-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 16px;
  padding: 18px 20px;
  border: 1px solid #f0d7d9;
  border-radius: 14px;
  background: #fff;
}
.sound-notice strong { color: var(--fg); }
.sound-notice p { margin: 3px 0 0; color: var(--muted); font-size: .86rem; }
.sound-button { flex: none; }
.order-alert {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 60;
  width: min(320px, calc(100vw - 32px));
  padding: 18px;
  border: 1px solid #e6ebe2;
  border-radius: 14px;
  background: #fff;
  color: #294438;
  box-shadow: 0 8px 24px #203d3140;
}
.order-alert p { margin: 6px 0 14px; font-size: .86rem; }
.order-alert-actions { display: flex; gap: 8px; }
@media (max-width: 480px) {
  .sound-notice { align-items: stretch; flex-direction: column; }
  .order-alert { right: 16px; bottom: 16px; }
}
</style>
