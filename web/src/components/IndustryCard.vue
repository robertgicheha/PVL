<script setup>
defineProps({ industry: { type: Object, required: true } });
</script>

<template>
  <article class="group relative overflow-hidden rounded-lg border border-line bg-white transition hover:shadow-lg">
    <div class="aspect-[4/3] overflow-hidden bg-line">
      <img v-if="industry.image" :src="industry.image" :srcset="imageSet(industry.image)" sizes="(min-width: 1024px) 400px, 100vw" :alt="industry.image_alt || ''" loading="lazy" width="640" height="480" class="size-full object-cover transition duration-500 group-hover:scale-105">
    </div>
    <div class="p-5">
      <h3 class="flex items-center gap-2 text-base"><Icon :name="industry.icon || 'building'" class="size-5 text-brand-700" /><RouterLink :to="`/industries/${industry.slug}`" class="after:absolute after:inset-0">{{ industry.title }}</RouterLink></h3>
      <p class="mt-2 text-sm text-ink-soft">{{ industry.excerpt }}</p>
      <span class="mt-3 inline-flex items-center gap-2 text-xs font-bold text-brand-700" aria-hidden="true">Learn More <Icon name="arrow" class="size-4" /></span>
    </div>
  </article>
</template>
