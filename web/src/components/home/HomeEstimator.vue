<script setup>
// Text on the left, the interactive estimator on the right, on a navy photo background.
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const tool = ref(null);
const bg = computed(() => props.home.projects[2]?.image || props.home.projects[0]?.image || '/brand/hero-1280.webp');
</script>

<template>
  <section v-show="tool?.available" class="relative isolate overflow-hidden text-white" aria-labelledby="estimator-title">
    <img :src="bg" alt="" loading="lazy" width="1280" height="720" class="absolute inset-0 -z-20 size-full object-cover">
    <div class="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950/95 via-navy-900/90 to-navy-800/80" />
    <div class="wrap grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-2 lg:gap-16">
      <div>
        <p class="text-xs font-bold tracking-widest text-brand-300 uppercase">{{ s.eyebrow }}</p>
        <h2 id="estimator-title" class="mt-3 text-3xl leading-tight text-white sm:text-4xl">{{ s.title }}</h2>
        <p class="mt-4 max-w-lg leading-relaxed text-slate-200">{{ s.text }}</p>
        <ul class="mt-6 space-y-3 text-sm text-slate-200">
          <li class="flex gap-3"><Icon name="check" class="mt-0.5 size-5 shrink-0 text-brand-300" /> Pick a building type and finish level</li>
          <li class="flex gap-3"><Icon name="check" class="mt-0.5 size-5 shrink-0 text-brand-300" /> Slide the floor area and watch the range change</li>
          <li class="flex gap-3"><Icon name="check" class="mt-0.5 size-5 shrink-0 text-brand-300" /> Send it to us and we will confirm it after a site visit</li>
        </ul>
      </div>
      <CostEstimator ref="tool" />
    </div>
  </section>
</template>
