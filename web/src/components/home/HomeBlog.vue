<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section v-if="home.posts.length" aria-labelledby="blog-title" class="band-tint">
    <div class="wrap pb-14 sm:pb-20">
    <SectionHead :eyebrow="s.eyebrow" :title="s.title" :to="s.button_url" :to-label="s.button_label" />
    <h3 id="blog-title" class="sr-only">Articles</h3>
    <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <PostCard v-for="p in home.posts.slice(0, s.count || 3)" :key="p.slug" :post="p" />
    </div>
  </div>
  </section>
</template>
