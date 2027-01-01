import { ValidationError } from './menu'

const DAY = 86_400_000

export interface Expense {
  id: string
  description: string
  amount: number
  date: string
  occurredAt: number
}

export function brazilDateKey(time: number): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(time)
}

export function brazilDayStart(value: unknown): number {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ValidationError('Informe uma data válida.')
  const date = new Date(`${value}T03:00:00.000Z`)
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new ValidationError('Informe uma data válida.')
  return date.getTime()
}

export function reportRange(from: unknown, to: unknown, now = Date.now()) {
  if (from === undefined && to === undefined) return { since: now - 30 * DAY, until: now }
  const since = brazilDayStart(from)
  const lastDay = brazilDayStart(to)
  if (lastDay < since || lastDay - since >= 365 * DAY) throw new ValidationError('Escolha um período de até 365 dias.')
  return { since, until: lastDay + DAY - 1 }
}

export function parseExpense(input: unknown, id: string): Expense {
  if (!input || typeof input !== 'object') throw new ValidationError('Despesa inválida.')
  const data = input as Record<string, unknown>
  const description = typeof data.description === 'string' ? data.description.trim() : ''
  if (!description || description.length > 120) throw new ValidationError('Informe uma descrição de até 120 caracteres.')
  if (typeof data.amount !== 'number' || !Number.isSafeInteger(data.amount) || data.amount < 1 || data.amount > 100_000_000) {
    throw new ValidationError('Informe um valor válido para a despesa.')
  }
  if (typeof data.date !== 'string') throw new ValidationError('Informe uma data válida.')
  const occurredAt = brazilDayStart(data.date)
  return { id, description, amount: data.amount, date: data.date, occurredAt }
}
