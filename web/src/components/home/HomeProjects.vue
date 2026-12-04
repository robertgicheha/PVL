<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section v-if="home.projects.length" class="bg-white" aria-labelledby="projects-title">
    <div class="wrap py-14 sm:py-16">
      <p class="eyebrow">{{ s.eyebrow }}</p>
      <div class="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h2 id="projects-title" class="text-2xl leading-tight font-bold sm:text-[1.7rem]">{{ s.title }}</h2>
        <RouterLink v-if="s.button_label" :to="s.button_url || '/projects'" class="link">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
      </div>
      <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ProjectCard v-for="p in home.projects.slice(0, s.count || 4)" :key="p.slug" :project="p" />
      </div>
    </div>
  </section>
</template>
