<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section v-if="home.blocks.why?.length" class="band-grey" aria-labelledby="why-title">
    <div class="wrap section">
      <SectionHead :eyebrow="s.eyebrow" :title="s.title" :text="s.text" :to="s.button_url" :to-label="s.button_label" />
      <h3 id="why-title" class="sr-only">Reasons</h3>
      <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FeatureCard v-for="w in home.blocks.why" :key="w.title" :item="w" />
      </div>
    </div>
  </section>
</template>
