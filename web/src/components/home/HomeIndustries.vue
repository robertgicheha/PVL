<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section v-if="home.industries.length" aria-labelledby="ind-title" class="band-tint">
    <div class="wrap section">
    <SectionHead :eyebrow="s.eyebrow" :title="s.title" :text="s.text" :to="s.button_url" :to-label="s.button_label" />
    <h3 id="ind-title" class="sr-only">Industries</h3>
    <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <IndustryCard v-for="i in home.industries.slice(0, s.count || 3)" :key="i.slug" :industry="i" class="sm:max-lg:[&:last-child:nth-child(odd)]:col-span-2" />
    </div>
  </div>
  </section>
</template>
