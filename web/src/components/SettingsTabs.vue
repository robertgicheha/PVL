<script setup>
const tabs = [['Site and business', '/admin/settings'], ['Brand colours', '/admin/settings/brand'], ['Metrics', '/admin/settings/metrics'], ['Email', '/admin/settings/email'], ['WhatsApp', '/admin/settings/whatsapp'], ['AI', '/admin/settings/ai'], ['Live chat', '/admin/settings/chat'], ['Environment (.env)', '/admin/settings/environment']];
</script>

<template>
  <nav aria-label="Settings sections" class="flex flex-wrap gap-2 border-b border-line pb-3">
    <RouterLink v-for="[label, to] in tabs" :key="to" :to="to" class="rounded px-3 py-2 text-sm font-semibold hover:bg-white" exact-active-class="bg-brand-700 !text-white">{{ label }}</RouterLink>
  </nav>
</template>
