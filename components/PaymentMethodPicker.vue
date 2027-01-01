<script setup lang="ts">
import { PAYMENT_OPTIONS, type ConfigurablePaymentMethod, type PaymentMethod } from '../utils/payments'

defineProps<{
  modelValue: PaymentMethod | ''
  methods: ConfigurablePaymentMethod[]
  total: number
}>()
const emit = defineEmits<{ 'update:modelValue': [value: ConfigurablePaymentMethod] }>()
</script>

<template>
  <fieldset class="payment-picker">
    <legend>Forma de pagamento</legend>
    <p v-if="total === 0" class="payment-hint">Sem pagamento: o total do pedido é zero.</p>
    <template v-else>
      <p class="payment-hint">O pagamento será confirmado pelo restaurante.</p>
      <div class="payment-options">
        <label v-for="option in PAYMENT_OPTIONS.filter(item => methods.includes(item.id))" :key="option.id" :class="{ selected: modelValue === option.id }">
          <input type="radio" name="payment-method" :value="option.id" :checked="modelValue === option.id" @change="emit('update:modelValue', option.id)">
          <AppIcon :name="option.icon" />
          <span>{{ option.label }}</span>
        </label>
      </div>
      <p v-if="!methods.length" class="payment-hint">Nenhuma forma de pagamento está disponível. Entre em contato com o restaurante.</p>
    </template>
  </fieldset>
</template>

<style scoped>
.payment-picker { margin: 0; padding: 0; border: 0; min-width: 0; }
.payment-picker legend { margin-bottom: 8px; color: var(--fg); font-weight: 750; }
.payment-hint { margin: 0 0 10px; color: #806f71; font-size: .8rem; }
.payment-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.payment-options label { display: flex; align-items: center; gap: 8px; min-width: 0; margin: 0; padding: 10px; border: 1px solid #eee1df; border-radius: 10px; background: #fff; font-size: .78rem; cursor: pointer; }
.payment-options label.selected { border-color: var(--brand); background: #fff6f4; }
.payment-options .app-icon { color: #b94a51; }
@media (max-width: 400px) { .payment-options { grid-template-columns: 1fr; } }
</style>
