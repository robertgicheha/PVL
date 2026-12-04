<script setup>
const props = defineProps({ service: { type: Object, required: true } });
const icons = { 'building-contractor': 'building', 'civil-engineering': 'pencil', 'construction-management': 'calendar', 'interior-design': 'home', 'land-development': 'map', 'renovations-alterations': 'pencil', waterproofing: 'shield' };
const icon = computed(() => icons[props.service.slug] || 'building');
</script>

<template>
  <article class="group relative flex flex-col rounded-lg border border-line bg-white p-6 transition hover:border-brand-300 hover:shadow-lg">
    <Icon :name="icon" class="size-11 text-brand-700" />
    <h3 class="mt-5 text-sm">
      <RouterLink :to="`/services/${service.slug}`" class="after:absolute after:inset-0">{{ service.title }}</RouterLink>
    </h3>
    <p class="mt-2 line-clamp-4 grow text-sm leading-relaxed text-ink-soft">{{ service.excerpt }}</p>
    <span class="mt-4 inline-flex items-center gap-2 text-xs font-bold text-brand-700" aria-hidden="true">Learn More <Icon name="arrow" class="size-4 transition group-hover:translate-x-1" /></span>
  </article>
</template>
