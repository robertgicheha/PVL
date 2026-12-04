<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section v-if="home.faqs.length" aria-labelledby="faq-title" class="band-grey">
    <div class="wrap section grid gap-10 lg:grid-cols-[1fr_2fr]">
    <div>
      <p class="eyebrow">{{ s.eyebrow }}</p>
      <h2 id="faq-title" class="mt-2 text-2xl leading-tight font-extrabold sm:text-3xl">{{ s.title }}</h2>
      <RouterLink v-if="s.button_label" :to="s.button_url || '/faq'" class="link mt-5">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
    </div>
    <FaqList :faqs="home.faqs.slice(0, s.count || 6)" />
  </div>
  </section>
</template>
