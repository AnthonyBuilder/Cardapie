<script setup lang="ts">
import type { PaymentStatus } from '../utils/orders'

defineProps<{ status: PaymentStatus }>()
</script>

<template>
  <span class="payment-status-badge" :class="`status-${status}`">
    <AppIcon :name="status === 'pago' ? 'check' : 'clock'" />
    {{ status === 'pago' ? 'Pagamento confirmado' : 'Pagamento pendente' }}
  </span>
</template>

<style scoped>
.payment-status-badge { display: inline-flex; align-items: center; gap: 5px; }
.payment-status-badge .app-icon { width: 14px; height: 14px; flex: none; }
.payment-status-badge.status-pendente { background: #fff3dd; color: #805313; }
.payment-status-badge.status-pago { background: #e9f5ed; color: #26734e; }
</style>
