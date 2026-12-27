<script setup lang="ts">
defineProps<{
  name: 'menu' | 'store' | 'share' | 'orders' | 'up' | 'down' | 'trash' | 'image' | 'chevron' | 'plus' | 'external' | 'logout' | 'clock' | 'pin' | 'search' | 'close' | 'link' | 'download' | 'message' | 'sparkle'
}>()
</script>

<template>
  <svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-if="name === 'menu'"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></template>
    <template v-else-if="name === 'store'"><path d="M4 10v10h16V10M3 4h18l1 4a3 3 0 0 1-5 2 3 3 0 0 1-5 0 3 3 0 0 1-5 0A3 3 0 0 1 2 8l1-4Z" /><path d="M9 20v-6h6v6" /></template>
    <template v-else-if="name === 'share'"><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" /></template>
    <template v-else-if="name === 'orders'"><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M8 8h8M8 12h8M8 16h5" /></template>
    <template v-else-if="name === 'up'"><path d="m6 11 6-6 6 6M12 5v14" /></template>
    <template v-else-if="name === 'down'"><path d="m6 13 6 6 6-6M12 19V5" /></template>
    <template v-else-if="name === 'trash'"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></template>
    <template v-else-if="name === 'image'"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="8.5" cy="9" r="1.5" /><path d="m4 17 5-5 3 3 2-2 6 5" /></template>
    <template v-else-if="name === 'chevron'"><path d="m7 10 5 5 5-5" /></template>
    <template v-else-if="name === 'plus'"><path d="M12 5v14M5 12h14" /></template>
    <template v-else-if="name === 'external'"><path d="M13 5h6v6M19 5l-8 8" /><path d="M19 14v5H5V5h5" /></template>
    <template v-else-if="name === 'logout'"><path d="M10 4H5v16h5m5-4 4-4-4-4m4 4H9" /></template>
    <template v-else-if="name === 'clock'"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></template>
    <template v-else-if="name === 'pin'"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></template>
    <template v-else-if="name === 'search'"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></template>
    <template v-else-if="name === 'close'"><path d="M6 6l12 12M18 6 6 18" /></template>
    <template v-else-if="name === 'link'"><path d="M10 13.5a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 4.8l-1.7 1.7" /><path d="M14 10.5a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 19.2l1.7-1.7" /></template>
    <template v-else-if="name === 'download'"><path d="M12 3v12m-4-4 4 4 4-4M5 17v3h14v-3" /></template>
    <template v-else-if="name === 'message'"><path d="M20 11.5a8 8 0 0 1-8 8 8.5 8.5 0 0 1-3.5-.8L4 20l1.3-4.5A8 8 0 1 1 20 11.5Z" /><path d="M8.5 11.5h7" /></template>
    <template v-else-if="name === 'sparkle'"><path d="m12 2 1.6 6.1L19 5l-3.1 5.4L22 12l-6.1 1.6L19 19l-5.4-3.1L12 22l-1.6-6.1L5 19l3.1-5.4L2 12l6.1-1.6L5 5l5.4 3.1Z" fill="currentColor" stroke="none" /></template>
  </svg>
</template>
