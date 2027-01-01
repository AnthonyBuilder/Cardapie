export const PAYMENT_OPTIONS = [
  { id: 'combinar', label: 'Combinar com o restaurante', icon: 'message' },
  { id: 'pix', label: 'Pix', icon: 'qr' },
  { id: 'dinheiro', label: 'Dinheiro', icon: 'cash' },
  { id: 'debito', label: 'Cartão de débito', icon: 'card' },
  { id: 'credito', label: 'Cartão de crédito', icon: 'card' },
  { id: 'bonuscred', label: 'BônusCred', icon: 'ticket' },
  { id: 'util_card', label: 'Útil Card', icon: 'ticket' },
  { id: 'cabal_vale', label: 'Cabal Vale', icon: 'ticket' },
  { id: 'biq', label: 'BIQ Benefícios', icon: 'ticket' },
  { id: 'vr_alimentacao', label: 'VR Alimentação', icon: 'ticket' },
  { id: 'vr_refeicao', label: 'VR Refeição', icon: 'ticket' },
  { id: 'pluxee', label: 'Pluxee', icon: 'ticket' },
  { id: 'sodexo', label: 'Sodexo', icon: 'ticket' },
  { id: 'greencard', label: 'GreenCard', icon: 'ticket' },
  { id: 'face_card', label: 'Face Card', icon: 'ticket' },
  { id: 'viasoft_pay', label: 'Viasoft Pay', icon: 'ticket' },
  { id: 'alelo', label: 'Alelo Alimentação / Refeição', icon: 'ticket' },
  { id: 'ticket_alimentacao', label: 'Ticket Alimentação', icon: 'ticket' },
  { id: 'ticket_restaurante', label: 'Ticket Restaurante', icon: 'ticket' },
] as const

export type ConfigurablePaymentMethod = typeof PAYMENT_OPTIONS[number]['id']
export type PaymentMethod = ConfigurablePaymentMethod | 'sem_pagamento'

export function isConfigurablePaymentMethod(value: unknown): value is ConfigurablePaymentMethod {
  return typeof value === 'string' && PAYMENT_OPTIONS.some((option) => option.id === value)
}

export function availablePaymentMethods(restaurant: { paymentMethods?: ConfigurablePaymentMethod[]; pixKey: string }): ConfigurablePaymentMethod[] {
  const methods: ConfigurablePaymentMethod[] = restaurant.paymentMethods ?? (restaurant.pixKey ? ['combinar', 'pix'] : ['combinar'])
  return methods.filter((method) => method !== 'pix' || !!restaurant.pixKey)
}

export function paymentMethodLabel(method: PaymentMethod | undefined): string {
  if (method === undefined) return 'Combinar com o restaurante'
  if (method === 'sem_pagamento') return 'Sem pagamento'
  return PAYMENT_OPTIONS.find((option) => option.id === method)?.label ?? method
}
