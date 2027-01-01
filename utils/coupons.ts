import { buildWhatsAppUrl, formatBrl, ValidationError } from './menu'

export interface Coupon {
  code: string
  amount: number
  createdAt: number
  usedBy: string | null
}

export function normalizeCouponCode(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-fA-F0-9]{16}$/.test(value.trim())) {
    throw new ValidationError('Informe um código de cupom válido.')
  }
  return value.trim().toUpperCase()
}

export function validateCouponAmount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > 100_000_000) {
    throw new ValidationError('Informe um valor válido para o cupom.')
  }
  return value
}

export function couponWhatsAppUrl(coupon: Pick<Coupon, 'code' | 'amount'>): string {
  const text = `Você ganhou um cupom de ${formatBrl(coupon.amount)} de desconto para sua próxima compra!\n\nCódigo: ${coupon.code}\n\nInforme o código no carrinho. O cupom é válido para uma utilização.`
  return buildWhatsAppUrl('', text)
}
