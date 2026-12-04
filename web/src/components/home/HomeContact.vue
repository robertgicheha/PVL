<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const image = computed(() => props.home.projects[1]);
</script>

<template>
  <section class="grid border-y border-line lg:grid-cols-2" aria-labelledby="touch-title">
    <div class="relative min-h-64 bg-line">
      <img v-if="image?.image" :src="image.image" :srcset="imageSet(image.image)" sizes="(min-width: 1024px) 50vw, 100vw" :alt="image.image_alt || ''" loading="lazy" width="1280" height="720" class="absolute inset-0 size-full object-cover">
    </div>
    <div class="bg-white"><div class="px-5 py-12 sm:px-12 lg:max-w-2xl">
      <p class="eyebrow">{{ s.eyebrow }}</p>
      <h2 id="touch-title" class="mt-2 text-2xl font-extrabold sm:text-3xl">{{ s.title }}</h2>
      <p class="mt-2 mb-6 text-sm text-ink-soft">{{ s.text }} <a :href="`tel:${site.phone?.replace(/\s/g, '')}`" class="font-semibold text-brand-700">{{ site.phone }}</a></p>
      <ContactForm />
    </div></div>
  </section>
</template>
