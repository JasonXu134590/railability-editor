<script setup lang="ts">
const { size = 23 } = defineProps<{ size?: number }>()
</script>

<template>
  <svg class="brand-mark" :width="size" :height="size" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="17" fill="var(--accent-primary-soft)" />
    <path d="M17 23v21M32 13v38M47 20v22" stroke="var(--accent-primary)" stroke-width="7" stroke-linecap="round" />
    <g fill="#fff">
      <circle cx="17" cy="34" r="2.5" />
      <circle cx="32" cy="25" r="2.5" />
      <circle cx="47" cy="33" r="2.5" />
    </g>
  </svg>
</template>
