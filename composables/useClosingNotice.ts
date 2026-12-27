import { closingNotice } from '../utils/closing'

export function useClosingNotice(restaurant: () => { open: boolean; closingTimes?: string[] } | null) {
  const now = ref<Date | null>(null)
  let timer: ReturnType<typeof setInterval> | undefined
  const update = () => { now.value = new Date() }

  onMounted(() => {
    update()
    timer = setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
  })
  onUnmounted(() => {
    if (timer) clearInterval(timer)
    document.removeEventListener('visibilitychange', update)
  })

  return computed(() => {
    const value = restaurant()
    return value && now.value ? closingNotice(value, now.value) : null
  })
}
