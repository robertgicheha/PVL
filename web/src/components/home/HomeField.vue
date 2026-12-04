<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const project = computed(() => props.home.projects[4] || props.home.projects[1] || props.home.projects[0]);
</script>

<template>
  <section class="band-steel" aria-labelledby="field-title">
    <div class="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div class="flex flex-col justify-center px-6 py-14 sm:px-12 lg:py-20 lg:pl-[max(2rem,calc((100vw-80rem)/2+2rem))]">
        <p class="eyebrow !text-brand-500">{{ s.eyebrow }}</p>
        <h2 id="field-title" class="mt-2 text-3xl leading-tight font-extrabold text-white sm:text-4xl">{{ s.title }}</h2>
        <p class="mt-4 max-w-md leading-relaxed text-slate-300">{{ s.text }}</p>
        <p v-if="project" class="mt-4 max-w-md text-sm text-slate-400">Pictured: <RouterLink :to="`/projects/${project.slug}`" class="font-semibold text-slate-200 underline">{{ project.title }}</RouterLink></p>
        <RouterLink v-if="s.button_label" :to="s.button_url || '/projects'" class="mt-6 inline-flex items-center gap-2 text-sm font-bold text-brand-300">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
      </div>
      <div v-if="project?.image" class="relative min-h-72 lg:min-h-[28rem]">
        <img :src="project.image" :srcset="imageSet(project.image)" sizes="(min-width: 1024px) 60vw, 100vw" :alt="project.image_alt || project.title" loading="lazy" width="1280" height="720" class="absolute inset-0 size-full object-cover">
      </div>
    </div>
  </section>
</template>
