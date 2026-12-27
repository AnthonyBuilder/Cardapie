export const CLOSING_DAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'] as const

export function emptyClosingTimes(): string[] {
  return CLOSING_DAYS.map(() => '')
}

export function validClosingTimes(value: unknown): value is string[] {
  return Array.isArray(value) && value.length === 7 &&
    Array.from(value).every((time) => typeof time === 'string' && (time === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(time)))
}

const brasiliaClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEK_SECONDS = 7 * 24 * 60 * 60

export function closingNotice(restaurant: { open: boolean; closingTimes?: string[] }, now: Date): { time: string; minutes: number } | null {
  if (!restaurant.open || !validClosingTimes(restaurant.closingTimes)) return null
  const parts = brasiliaClock.formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value
  const day = weekdays.indexOf(part('weekday') || '')
  const [hour, minute, second] = [part('hour'), part('minute'), part('second')].map((value) => value === undefined ? NaN : Number(value))
  if (day < 0 || ![hour, minute, second].every(Number.isFinite)) throw new Error('Não foi possível determinar o horário de Brasília.')
  const currentSeconds = day * 86400 + hour * 3600 + minute * 60 + second + now.getUTCMilliseconds() / 1000

  for (let offset = 0; offset <= 1; offset++) {
    const closingDay = (day + offset) % 7
    const time = restaurant.closingTimes[closingDay]
    if (!time) continue
    const [hour, minute] = time.split(':').map(Number)
    let remaining = closingDay * 86400 + hour * 3600 + minute * 60 - currentSeconds
    if (remaining <= 0) remaining += WEEK_SECONDS
    if (remaining <= 600) return { time, minutes: Math.ceil(remaining / 60) }
  }
  return null
}
