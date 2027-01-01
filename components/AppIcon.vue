<script setup lang="ts">
defineProps<{
  name: 'menu' | 'store' | 'share' | 'orders' | 'up' | 'down' | 'trash' | 'image' | 'chevron' | 'plus' | 'external' | 'logout' | 'clock' | 'pin' | 'search' | 'close' | 'link' | 'download' | 'message' | 'sparkle' | 'cart' | 'user' | 'bell' | 'chart' | 'check' | 'arrow-left' | 'arrow-right' | 'arrow-up-right' | 'qr' | 'barcode' | 'mobile' | 'utensils' | 'ticket' | 'card' | 'cash'
}>()
</script>

<template>
  <svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-if="name === 'menu'"><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v18H7.5A2.5 2.5 0 0 1 5 17.5z" /><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H19M9 6h6M9 9.5h6" /></template>
    <template v-else-if="name === 'store'"><path d="M4 10v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9M3.5 3.5h17l1 4a3 3 0 0 1-5 2 3 3 0 0 1-4.5 0 3 3 0 0 1-4.5 0 3 3 0 0 1-5-2z" /><path d="M9 21v-6h6v6" /></template>
    <template v-else-if="name === 'share'"><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" /></template>
    <template v-else-if="name === 'orders'"><path d="M6 3h12a1 1 0 0 1 1 1v17l-3.5-2-3.5 2-3.5-2L5 21V4a1 1 0 0 1 1-1z" /><path d="M8.5 8h7M8.5 12h7M8.5 16h4" /></template>
    <template v-else-if="name === 'up'"><path d="m6 11 6-6 6 6M12 5v14" /></template>
    <template v-else-if="name === 'down'"><path d="m6 13 6 6 6-6M12 19V5" /></template>
    <template v-else-if="name === 'trash'"><path d="M4 7h16M9 7V4.5h6V7m3.5 0-.8 11.5a2 2 0 0 1-2 1.8H8.3a2 2 0 0 1-2-1.8L5.5 7M10 11v5m4-5v5" /></template>
    <template v-else-if="name === 'image'"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="8.5" cy="9" r="1.5" /><path d="m4 17 4.5-4.5a1 1 0 0 1 1.4 0l2.4 2.4 1.5-1.5a1 1 0 0 1 1.4 0L20 18" /></template>
    <template v-else-if="name === 'chevron'"><path d="m7 10 5 5 5-5" /></template>
    <template v-else-if="name === 'plus'"><path d="M12 5v14M5 12h14" /></template>
    <template v-else-if="name === 'external'"><path d="M13 5h6v6M19 5l-8 8" /><path d="M19 14v5H5V5h5" /></template>
    <template v-else-if="name === 'logout'"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4m5-4 4-4-4-4m4 4H9" /></template>
    <template v-else-if="name === 'clock'"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></template>
    <template v-else-if="name === 'pin'"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></template>
    <template v-else-if="name === 'search'"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></template>
    <template v-else-if="name === 'close'"><path d="M6 6l12 12M18 6 6 18" /></template>
    <template v-else-if="name === 'link'"><path d="M10 13.5a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 4.8l-1.7 1.7" /><path d="M14 10.5a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 19.2l1.7-1.7" /></template>
    <template v-else-if="name === 'download'"><path d="M12 3v12m-4-4 4 4 4-4M5 17v3h14v-3" /></template>
    <template v-else-if="name === 'message'"><path d="M20 11.5a8 8 0 0 1-8 8 8.5 8.5 0 0 1-3.5-.8L4 20l1.3-4.5A8 8 0 1 1 20 11.5Z" /><path d="M8.5 10h7M8.5 13h4.5" /></template>
    <template v-else-if="name === 'cart'"><path d="M3 4h2l2 10.5h10.5l2-7.5H6" /><circle cx="9" cy="19" r="1" /><circle cx="17" cy="19" r="1" /></template>
    <template v-else-if="name === 'user'"><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></template>
    <template v-else-if="name === 'bell'"><path d="M18 8a6 6 0 0 0-12 0c0 6-2 6-2 8h16c0-2-2-2-2-8M10 19a2 2 0 0 0 4 0" /></template>
    <template v-else-if="name === 'chart'"><path d="M4 4v16h16M8 16v-4M12 16V8M16 16v-6M20 16V6" /></template>
    <template v-else-if="name === 'check'"><path d="m5 12 4.5 4.5L19 7" /></template>
    <template v-else-if="name === 'arrow-left'"><path d="M19 12H5m7-7-7 7 7 7" /></template>
    <template v-else-if="name === 'arrow-right'"><path d="M5 12h14m-7-7 7 7-7 7" /></template>
    <template v-else-if="name === 'arrow-up-right'"><path d="M6 18 18 6M8 6h10v10" /></template>
    <template v-else-if="name === 'qr'"><rect x="3" y="3" width="6" height="6" rx="1" /><rect x="15" y="3" width="6" height="6" rx="1" /><rect x="3" y="15" width="6" height="6" rx="1" /><path d="M15 15h2v2h-2zM21 15v2M15 21h2M21 21h-2" /></template>
    <template v-else-if="name === 'barcode'"><path d="M3 5v14M6 5v14M9 5v14M13 5v14M15 5v14M19 5v14M21 5v14" /></template>
    <template v-else-if="name === 'ticket'"><path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4zM12 8v.01M12 12v.01M12 16v.01" /></template>
    <template v-else-if="name === 'card'"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18M7 15h4" /></template>
    <template v-else-if="name === 'cash'"><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9h.01M18 15h.01" /></template>
    <template v-else-if="name === 'mobile'"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M10 5h4M11 18.5h2" /></template>
    <template v-else-if="name === 'utensils'"><path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M17 21V3c-2 2-3 5-3 9h3" /></template>
    <template v-else-if="name === 'sparkle'"><path d="m12 2 1.6 6.1L19 5l-3.1 5.4L22 12l-6.1 1.6L19 19l-5.4-3.1L12 22l-1.6-6.1L5 19l3.1-5.4L2 12l6.1-1.6L5 5l5.4 3.1Z" fill="currentColor" stroke="none" /></template>
  </svg>
</template>
