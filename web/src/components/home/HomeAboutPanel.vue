<script setup>
// Three panels side by side: the about text, a large photo, and vision, mission and values on navy.
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const page = computed(() => props.home.page || {});
const photo = computed(() => props.home.projects[5] || props.home.projects[1] || props.home.projects[0]);
</script>

<template>
  <section class="grid bg-white lg:grid-cols-[1.05fr_1fr_0.95fr]" aria-labelledby="panel-title">
    <div class="flex flex-col justify-center px-6 py-14 sm:px-12 lg:py-20 lg:pl-[max(2rem,calc((100vw-80rem)/2+2rem))]">
      <p class="eyebrow">{{ s.eyebrow }}</p>
      <h2 id="panel-title" class="mt-3 text-3xl leading-tight text-navy-900 sm:text-4xl">{{ s.title }}</h2>
      <div class="prose-pv mt-2" v-html="page.body" />
      <RouterLink v-if="s.button_label" :to="s.button_url || '/about'" class="mt-4 inline-flex items-center gap-2 text-sm font-bold tracking-wide text-brand-700 uppercase">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
    </div>
    <div class="relative min-h-72 bg-navy-900">
      <img v-if="photo?.image" :src="photo.image" :srcset="imageSet(photo.image)" sizes="(min-width: 1024px) 34vw, 100vw" :alt="photo.image_alt || photo.title" loading="lazy" width="1280" height="720" class="absolute inset-0 size-full object-cover">
    </div>
    <div class="band-navy flex flex-col justify-center px-6 py-14 sm:px-10 lg:py-16 lg:pr-[max(2rem,calc((100vw-80rem)/2+2rem))]">
      <ul class="divide-y divide-white/20">
        <li v-for="v in home.blocks.values" :key="v.title" class="flex gap-5 py-6 first:pt-0 last:pb-0">
          <span class="grid size-12 shrink-0 place-items-center rounded-full border border-brand-300 text-brand-300"><Icon :name="v.icon || 'check'" class="size-6" /></span>
          <div><h3 class="text-sm font-bold tracking-[0.2em] text-white uppercase">{{ v.title.replace(/^Our /, '') }}</h3><p class="mt-2 text-sm leading-relaxed text-slate-300">{{ v.text }}</p></div>
        </li>
      </ul>
    </div>
  </section>
</template>
