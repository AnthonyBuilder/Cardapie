<script setup lang="ts">
import type { Customer } from '../utils/menu'
import { orderStatusLabel, type OrderStatus } from '../utils/orders'

defineProps<{ status: OrderStatus; mode?: Customer['mode'] }>()

const statusIcons = {
  novo: 'orders',
  preparo: 'utensils',
  pronto: 'bell',
  saiu_entrega: 'arrow-right',
  concluido: 'check',
  cancelado: 'close',
} as const satisfies Record<OrderStatus, string>
</script>

<template>
  <span class="order-status-badge" :class="`status-${status}`"><AppIcon :name="statusIcons[status]" /> {{ orderStatusLabel(status, mode) }}</span>
</template>

<style scoped>
.order-status-badge { display: inline-flex; align-items: center; gap: 5px; }
.order-status-badge .app-icon { width: 14px; height: 14px; flex: none; }
.order-status-badge.status-novo { background: #e7f2fa; color: #285d84; }
.order-status-badge.status-preparo { background: #fff3dd; color: #805313; }
.order-status-badge.status-pronto { background: #e3f4f2; color: #176168; }
.order-status-badge.status-saiu_entrega { background: #f0ecfa; color: #59458d; }
.order-status-badge.status-concluido { background: #e9f5ed; color: #26734e; }
.order-status-badge.status-cancelado { background: #f4eeee; color: #765e60; }
</style>
