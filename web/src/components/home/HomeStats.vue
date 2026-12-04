<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
// Figures from "Cards and blocks" (group stats) if staff added any, otherwise live counts from the database.
const stats = computed(() => (props.home.blocks.stats?.length
  ? props.home.blocks.stats.map((b) => [b.icon || 'check', b.value, b.title])
  : [
    ['building', props.site.counts.projects, 'Projects in our portfolio'],
    ['pencil', props.site.services.length, 'Construction services'],
    ['map', props.site.counts.counties, 'Counties with projects'],
    ['calendar', 'Mon–Fri', '8:00 AM – 5:00 PM'],
  ]));
</script>

<template>
  <section class="border-y border-brand-100 bg-brand-50" aria-label="At a glance">
    <ul class="wrap grid grid-cols-2 gap-y-8 py-9 lg:grid-cols-4 lg:divide-x lg:divide-brand-200">
      <li v-for="[icon, value, label] in stats" :key="label" class="flex flex-col items-center justify-center gap-3 px-3 text-center sm:flex-row sm:gap-4 sm:text-left">
        <Icon :name="icon" class="size-12 shrink-0 text-brand-700" />
        <p><span class="block text-3xl leading-none font-bold">{{ value }}</span><span class="mt-1 block text-xs text-ink-soft sm:text-sm">{{ label }}</span></p>
      </li>
    </ul>
  </section>
</template>
