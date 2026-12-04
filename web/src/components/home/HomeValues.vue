<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const bg = computed(() => props.home.projects[2]?.image || props.home.projects[0]?.image);
</script>

<template>
  <section v-if="home.blocks.values?.length" class="relative isolate overflow-hidden band-steel" aria-labelledby="values-title">
    <img v-if="bg" :src="bg" :srcset="imageSet(bg)" sizes="100vw" alt="" loading="lazy" width="1280" height="720" class="absolute inset-0 -z-10 size-full object-cover opacity-50">
    <div class="absolute inset-0 -z-10 bg-gradient-to-r from-steel-900/95 via-steel-900/80 to-brand-800/40" />
    <div class="wrap grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:items-center">
      <div>
        <p class="eyebrow !text-brand-500">{{ s.eyebrow }}</p>
        <h2 id="values-title" class="mt-2 text-3xl leading-tight font-extrabold text-white sm:text-4xl">{{ s.title }}</h2>
        <p class="mt-4 max-w-md leading-relaxed text-slate-300">{{ s.text }}</p>
        <RouterLink v-if="s.button_label" :to="s.button_url || '/about'" class="btn mt-7 bg-brand-500 text-night hover:bg-brand-300">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
      </div>
      <ul class="space-y-6">
        <li v-for="v in home.blocks.values" :key="v.title" class="flex gap-4">
          <span class="mt-1.5 size-3 shrink-0 rounded-full bg-brand-500 ring-4 ring-brand-500/25" aria-hidden="true" />
          <div><h3 class="text-lg text-white">{{ v.title }}</h3><p class="mt-1 text-sm leading-relaxed text-slate-300">{{ v.text }}</p></div>
        </li>
      </ul>
    </div>
  </section>
</template>
