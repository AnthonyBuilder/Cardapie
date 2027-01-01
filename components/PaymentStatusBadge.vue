<script setup lang="ts">
import type { PaymentStatus } from '../utils/orders'
import type { PaymentMethod } from '../utils/payments'

defineProps<{ status: PaymentStatus; method?: PaymentMethod }>()
</script>

<template>
  <span class="payment-status-badge" :class="`status-${method === 'sem_pagamento' ? 'pago' : status}`">
    <AppIcon :name="method === 'sem_pagamento' || status === 'pago' ? 'check' : 'clock'" />
    {{ method === 'sem_pagamento' ? 'Sem pagamento' : status === 'pago' ? 'Pagamento confirmado' : 'Pagamento pendente' }}
  </span>
</template>

<style scoped>
.payment-status-badge { display: inline-flex; align-items: center; gap: 5px; }
.payment-status-badge .app-icon { width: 14px; height: 14px; flex: none; }
.payment-status-badge.status-pendente { background: #fff3dd; color: #805313; }
.payment-status-badge.status-pago { background: #e9f5ed; color: #26734e; }
</style>
