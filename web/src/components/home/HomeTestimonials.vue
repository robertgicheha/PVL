<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section v-if="home.testimonials.length" aria-labelledby="test-title" class="bg-white">
    <div class="wrap section grid gap-8 lg:grid-cols-[1fr_3fr]">
    <div>
      <p class="eyebrow">{{ s.eyebrow }}</p>
      <h2 id="test-title" class="mt-2 text-2xl leading-tight font-extrabold sm:text-3xl">{{ s.title }}</h2>
      <RouterLink v-if="s.button_label" :to="s.button_url || '/testimonials'" class="link mt-5">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
      <a v-if="site.googleReviewUrl" :href="site.googleReviewUrl" class="link mt-3 block" target="_blank" rel="noopener">Leave a Google review</a>
    </div>
    <ul class="grid gap-4 md:grid-cols-3">
      <li v-for="t in home.testimonials.slice(0, s.count || 3)" :key="t.name"><TestimonialCard :item="t" /></li>
    </ul>
  </div>
  </section>
</template>
