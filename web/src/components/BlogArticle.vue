<script setup>
// One article, in the single-post layout: a grey page band with the breadcrumb, then the article (photo, title, a line
// with author, date, category and reading time, the text, tags, previous / next, share, author and comments) beside a
// sidebar (categories, search, top posts, advice, project photos).
import { formatDate, imageSet } from '../composables/useSite.js';
import { useRuntimeConfig } from '../composables/nuxt-compat.js';
import BlogSidebar from './blog/BlogSidebar.vue';
import BlogComments from './blog/BlogComments.vue';

const props = defineProps({ post: { type: Object, required: true }, extras: { type: Object, default: null } });
const base = useRuntimeConfig().public.siteUrl.replace(/\/$/, '');
const url = computed(() => `${base}/blog/${props.post.slug}`);
const tags = computed(() => (props.post.tags || '').split(',').map((t) => t.trim()).filter(Boolean));
const minutes = computed(() => Math.max(1, Math.round(String(props.post.body || '').replace(/<[^>]+>/g, ' ').split(/\s+/).length / 220)));

// Each subheading gets an anchor, for the list of contents.
const article = computed(() => {
  const contents = [];
  const html = String(props.post.body || '').replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner) => {
    const id = `${props.post.slug}-${contents.length + 1}`.slice(-80);
    contents.push({ id, title: inner.replace(/<[^>]+>/g, '') });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html, contents };
});
</script>

<template>
  <div>
    <!-- ═══════════════ PAGE BAND: section name and breadcrumb ═══════════════ -->
    <section class="st-navy">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-8 sm:px-6 md:py-10">
        <p class="text-2xl font-semibold text-white">Blog</p>
        <nav aria-label="Breadcrumb" class="text-sm text-blue-100">
          <router-link to="/" class="hover:underline">Home</router-link> /
          <router-link to="/blog" class="hover:underline">Blog</router-link>
          <template v-if="post.category"> / <router-link :to="{ path: '/blog', query: { category: post.category }, hash: '#articles' }" class="hover:underline">{{ post.category }}</router-link></template>
        </nav>
      </div>
    </section>

    <!-- ═══════════════ ARTICLE AND SIDEBAR ═══════════════ -->
    <section class="bg-background py-12 md:py-16">
      <div class="mx-auto grid w-full max-w-6xl gap-12 px-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <article class="min-w-0">
          <img v-if="post.image" :src="post.image" :srcset="imageSet(post.image)" sizes="(min-width: 1152px) 760px, 100vw" :alt="post.image_alt || post.title" width="1280" height="853" fetchpriority="high" class="aspect-[3/2] w-full object-cover" />
          <h1 class="mt-8 text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground sm:text-[2.1rem]">{{ post.title }}</h1>
          <p class="mt-3 text-xs italic text-muted-foreground">
            By {{ post.author?.name || 'Pawil Ventures' }} – <time :datetime="post.publish_at">{{ formatDate(post.publish_at) }}</time>
            <template v-if="post.category"> – <router-link :to="{ path: '/blog', query: { category: post.category }, hash: '#articles' }" class="hover:text-primary">{{ post.category }}</router-link></template>
            – {{ minutes }} min read
          </p>

          <details v-if="article.contents.length > 2" class="mt-7 border border-border bg-[var(--brand-light,#f0f4f4)] px-5 py-3 text-sm">
            <summary class="cursor-pointer font-semibold text-foreground">In this article</summary>
            <ol class="mt-3 list-decimal space-y-1.5 pl-5 text-muted-foreground">
              <li v-for="part in article.contents" :key="part.id"><a :href="`#${part.id}`" class="hover:text-primary">{{ part.title }}</a></li>
            </ol>
          </details>

          <div class="prose-pv article-body single-body mt-7" v-html="article.html"></div>

          <!-- Every post links to its service page. -->
          <aside v-if="post.service" class="mt-10 border-l-4 border-[var(--brand-blue,#05a7e8)] bg-[var(--brand-light,#f0f4f4)] p-6">
            <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Related service</p>
            <p class="mt-2 text-xl font-semibold text-foreground">{{ post.service.title }}</p>
            <p class="mt-2 text-sm text-muted-foreground">{{ post.service.excerpt }}</p>
            <router-link :to="`/services/${post.service.slug}`" class="st-btn mt-4 gap-2">See {{ post.service.title }} <Icon name="arrow" class="size-4" /></router-link>
          </aside>

          <!-- Tags, then previous and next -->
          <div class="mt-10 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-8">
            <ul v-if="tags.length" class="flex flex-wrap gap-2" aria-label="Tags">
              <li v-for="tag in tags" :key="tag"><router-link :to="{ path: '/blog', query: { tag }, hash: '#articles' }" class="inline-block rounded-full bg-muted px-4 py-2 text-xs text-foreground hover:bg-[var(--st-navy)] hover:text-white">{{ tag }}</router-link></li>
            </ul>
            <span v-else></span>
            <nav class="flex flex-wrap gap-3" aria-label="More articles">
              <router-link v-if="post.previous" :to="`/blog/${post.previous.slug}`" class="inline-flex min-h-10 items-center gap-2 border-2 border-[var(--st-navy)] px-4 text-xs font-semibold text-foreground hover:bg-[var(--st-navy)] hover:text-white" :title="post.previous.title" rel="prev"><Icon name="left" class="size-3.5" />Previous post</router-link>
              <router-link v-if="post.next" :to="`/blog/${post.next.slug}`" class="inline-flex min-h-10 items-center gap-2 border-2 border-[var(--st-navy)] px-4 text-xs font-semibold text-foreground hover:bg-[var(--st-navy)] hover:text-white" :title="post.next.title" rel="next">Next post<Icon name="right" class="size-3.5" /></router-link>
            </nav>
          </div>

          <ShareBar class="mt-8" :url="url" :title="post.title" :text="post.excerpt" label="Share this article" compact />

          <div v-if="post.author" class="mt-8 flex gap-4 bg-[var(--brand-light,#f0f4f4)] p-5">
            <img v-if="post.author.photo" :src="post.author.photo" alt="" class="size-14 rounded-full object-cover" loading="lazy" />
            <div><p class="text-sm font-semibold text-foreground">{{ post.author.name }}</p><p class="text-xs text-primary">{{ post.author.role }}</p><p class="mt-1 text-sm text-muted-foreground">{{ post.author.bio }}</p></div>
          </div>

          <BlogComments class="mt-10" :slug="post.slug" :comments="post.comments || []" />
        </article>

        <BlogSidebar v-if="extras" :extras="extras" :current="post.slug" />
      </div>
    </section>
  </div>
</template>

<style scoped>
/* A pulled quote, as in the single-post design: larger, darker text between quotation marks. */
.single-body :deep(blockquote) { margin: 2rem 0; border: 0; padding: 0; font-style: normal; font-size: 1.12rem; line-height: 1.6; font-weight: 500; color: var(--color-foreground); }
.single-body :deep(blockquote)::before { content: '\201C\00a0'; }
.single-body :deep(blockquote)::after { content: '\00a0\201D'; }
.single-body :deep(blockquote p) { display: inline; margin: 0; }
</style>
