<script setup>
defineProps({ project: { type: Object, required: true }, heading: { type: String, default: 'h3' } });
</script>

<template>
  <article class="card group relative overflow-hidden transition hover:shadow-lg">
    <div class="aspect-[4/3] overflow-hidden bg-line">
      <img v-if="project.image" :src="project.image" :srcset="imageSet(project.image)" sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" :alt="project.image_alt || project.title" loading="lazy" width="640" height="480" class="size-full object-cover transition duration-500 group-hover:scale-105">
    </div>
    <div class="p-4">
      <component :is="heading" class="text-sm leading-snug">
        <RouterLink :to="`/projects/${project.slug}`" class="after:absolute after:inset-0">{{ project.title }}</RouterLink>
      </component>
      <p class="mt-1.5 text-xs text-ink-soft">{{ project.category }}</p>
      <p class="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-soft">
        <span v-if="project.county">{{ project.county }}</span>
        <span v-if="project.project_status === 'proposed'" class="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">Proposed design</span>
        <span v-else-if="project.project_status === 'ongoing'" class="rounded bg-brand-100 px-1.5 py-0.5 font-semibold text-brand-800">Ongoing</span>
      </p>
    </div>
  </article>
</template>
