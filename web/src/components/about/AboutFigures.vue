<script setup>
// The row of figures from the About page. Without figures it shows the live counts from the website.
const props = defineProps({ figures: { type: Array, default: null } }); // [[number, label], ...]
const { data: site } = await useSite();
const rows = computed(() => props.figures || [
  [site.value.counts.projects, 'Projects in our portfolio'], [site.value.services.length, 'Construction services'],
  [site.value.counts.counties, 'Counties with projects'], [site.value.industries.length, 'Industries served'],
]);
</script>

<template>
  <section class="st-light">
    <dl class="mx-auto grid w-full max-w-6xl grid-cols-2 gap-y-8 px-6 py-12 lg:grid-cols-4 lg:divide-x lg:divide-border">
      <div v-for="[number, label] in rows" :key="label" class="flex flex-col-reverse px-4 text-center">
        <dt class="mt-1 text-xs text-muted-foreground">{{ label }}</dt>
        <dd class="text-3xl font-semibold text-primary tabular-nums">{{ number }}</dd>
      </div>
    </dl>
  </section>
</template>
