<script setup>
import PostShare from './PostShare.vue';

defineProps({ post: { type: Object, required: true }, heading: { type: String, default: 'h3' } });
</script>

<template>
  <article class="card group relative flex flex-col overflow-hidden">
    <div class="aspect-video overflow-hidden bg-brand-100">
      <img v-if="post.image" :src="post.image" :srcset="imageSet(post.image)" sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" alt="" loading="lazy" width="640" height="360" class="size-full object-cover transition duration-500 group-hover:scale-105">
    </div>
    <div class="flex grow flex-col p-5">
      <p class="text-xs font-semibold text-ink-soft">{{ post.category }} · <time :datetime="post.publish_at">{{ formatDate(post.publish_at) }}</time></p>
      <component :is="heading" class="mt-2 text-base leading-snug">
        <RouterLink :to="`/blog/${post.slug}`" class="after:absolute after:inset-0">{{ post.title }}</RouterLink>
      </component>
      <p class="mt-2 line-clamp-3 text-sm text-ink-soft">{{ post.excerpt }}</p>
    </div>
    <PostShare :post="post" />
  </article>
</template>
