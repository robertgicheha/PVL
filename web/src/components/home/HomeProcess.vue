<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section v-if="home.blocks.process?.length" class="border-y border-brand-100 bg-brand-50" aria-labelledby="proc-title">
    <div class="wrap grid gap-10 py-14 lg:grid-cols-[1fr_2.4fr] lg:items-center">
      <div>
        <p class="eyebrow">{{ s.eyebrow }}</p>
        <h2 id="proc-title" class="mt-2 text-2xl leading-tight font-extrabold sm:text-3xl">{{ s.title }}</h2>
        <p class="mt-3 text-sm text-ink-soft">{{ s.text }}</p>
        <RouterLink v-if="s.button_label" :to="s.button_url || '/why-choose-us'" class="btn-brand mt-6">{{ s.button_label }}</RouterLink>
      </div>
      <ProcessSteps :steps="home.blocks.process" bg="ring-brand-50" />
    </div>
  </section>
</template>
