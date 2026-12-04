<script setup>
// A photo band with a heading, a sentence and a button. Used between sections. Photo, wording and link
// are edited in Dashboard > Home page, and the same section can be added as many times as needed.
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
// With no photo chosen, a project photo is used (a different one for each banner).
const image = computed(() => props.s.image && props.s.image !== '/brand/hero-1280.webp' ? props.s.image : props.home.projects[props.s.id === 'banner' ? 3 : 6]?.image || '/brand/hero-1280.webp');
</script>

<template>
  <section class="relative isolate overflow-hidden text-white" :aria-label="s.title">
    <img :src="image" :srcset="imageSet(image)" sizes="100vw" alt="" loading="lazy" width="1280" height="720" class="absolute inset-0 -z-20 size-full object-cover">
    <div class="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950/95 via-navy-900/85 to-navy-700/55" />
    <div class="wrap py-14 sm:py-20">
      <p v-if="s.eyebrow" class="text-xs font-bold tracking-widest text-brand-300 uppercase">{{ s.eyebrow }}</p>
      <h2 class="mt-2 max-w-2xl text-2xl leading-tight text-white sm:text-4xl">{{ s.title }}</h2>
      <p v-if="s.text" class="mt-4 max-w-2xl leading-relaxed text-slate-200">{{ s.text }}</p>
      <RouterLink v-if="s.button_label" :to="s.button_url || '/contact'" class="btn pill-btn mt-7 rounded-full pr-6 pl-2">
        <span class="grid size-8 place-items-center rounded-full bg-navy-900 text-white"><Icon name="arrow" class="size-4" /></span>
        {{ s.button_label }}
      </RouterLink>
    </div>
  </section>
</template>
