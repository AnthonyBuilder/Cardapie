<script setup lang="ts" generic="T extends string">
defineProps<{
  modelValue: T
  label: string
  eyebrow: string
  title: string
  hint: string
  items: ReadonlyArray<{ id: T; label: string; icon: 'chart' | 'orders' | 'card' | 'cash' | 'clock' | 'menu' | 'store' | 'ticket' | 'link' }>
}>()

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
</script>

<template>
  <aside class="section-sidebar">
    <div class="section-sidebar-heading"><span>{{ eyebrow }}</span><strong>{{ title }}</strong></div>
    <nav class="section-nav" :aria-label="label">
      <button v-for="item in items" :key="item.id" type="button" :class="{ active: modelValue === item.id }" :aria-pressed="modelValue === item.id" @click="emit('update:modelValue', item.id)">
        <AppIcon :name="item.icon" /><span>{{ item.label }}</span>
      </button>
    </nav>
    <p class="section-sidebar-hint">{{ hint }}</p>
  </aside>
</template>

<style scoped>
.section-sidebar { position: sticky; top: 100px; display: grid; gap: 16px; padding: 18px 12px; border: 1px solid #f0e2e0; border-radius: 16px; background: #fff; }
.section-sidebar-heading { display: grid; gap: 4px; padding: 0 10px; }
.section-sidebar-heading span { color: #a67173; font-size: .62rem; font-weight: 800; letter-spacing: .1em; }
.section-sidebar-heading strong { color: #49383b; font-size: .9rem; }
.section-nav { display: grid; gap: 4px; max-height: min(60vh, 500px); overflow-y: auto; scrollbar-width: thin; }
.section-nav button { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; min-height: 44px; padding: 10px 12px; border: 0; border-radius: 10px; background: transparent; color: #705d60; text-align: left; font-size: .8rem; font-weight: 700; overflow-wrap: anywhere; cursor: pointer; }
.section-nav button:hover { background: #faf1ef; }
.section-nav button.active { background: #b93e48; color: #fff; }
.section-nav .app-icon { width: 18px; height: 18px; flex: none; }
.section-sidebar-hint { margin: 0; padding: 12px 10px 0; border-top: 1px solid #f2e8e6; color: #8d7b7d; font-size: .72rem; line-height: 1.5; }
@media (prefers-reduced-motion: no-preference) {
  .section-nav button { transition: background-color .2s ease, color .2s ease; }
}
@media (max-width: 760px) {
  .section-sidebar { position: static; gap: 10px; padding: 14px; }
  .section-nav { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; max-height: 240px; }
  .section-nav button { justify-content: center; gap: 6px; padding: 9px 5px; text-align: center; font-size: .72rem; }
  .section-nav .app-icon { width: 16px; height: 16px; }
  .section-sidebar-hint { display: none; }
}
@media (max-width: 370px) {
  .section-nav { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
