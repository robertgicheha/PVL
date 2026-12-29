<script setup>
import { useRuntimeConfig } from '../composables/nuxt-compat.js';
import ShareBar from './ShareBar.vue';

const props = defineProps({ post: { type: Object, required: true } });
const base = useRuntimeConfig().public.siteUrl.replace(/\/$/, '');
const url = computed(() => `${base}/blog/${props.post.slug}`);
const open = ref(false);
const root = ref(null);
const toggle = () => { open.value = !open.value; };
const close = () => { open.value = false; };
const onDocClick = (e) => { if (open.value && root.value && !root.value.contains(e.target)) open.value = false; };
onMounted(() => document.addEventListener('click', onDocClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocClick));
</script>

<template>
  <div ref="root" class="post-share" @keydown.esc="close">
    <button type="button" class="post-share-trigger" :aria-expanded="open" aria-label="Share article" title="Share article" @click.stop.prevent="toggle">
      <svg viewBox="0 0 24 24" class="size-4" fill="currentColor" aria-hidden="true"><path d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z" /></svg>
      <span>Share</span>
    </button>
    <div v-if="open" class="post-share-popover" @click.stop>
      <ShareBar :url="url" :title="post.title" :text="post.excerpt || ''" label="Share this article" compact />
    </div>
  </div>
</template>

<style scoped>
.post-share { position: absolute; right: 0.75rem; bottom: 0.75rem; z-index: 20; }
.post-share-trigger {
  display: inline-flex; align-items: center; gap: 0.35rem; min-height: 2rem;
  padding: 0.25rem 0.65rem; border-radius: 999px; font-size: 0.7rem; font-weight: 600;
  border: 1px solid var(--color-border); background: var(--color-card); color: var(--color-foreground);
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.12); transition: background-color .15s, color .15s;
}
.post-share-trigger:hover, .post-share-trigger:focus-visible { background: var(--color-primary); border-color: var(--color-primary); color: #fff; }
.post-share-popover {
  position: absolute; right: 0; bottom: calc(100% + 0.5rem);
  width: min(21rem, calc(100vw - 2rem)); padding: 0.9rem;
  border: 1px solid var(--color-border); border-radius: 0.75rem;
  background: var(--color-card); color: var(--color-foreground); box-shadow: 0 12px 32px rgb(0 0 0 / 0.18);
}
</style>
