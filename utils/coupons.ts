import { ValidationError } from './menu'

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
