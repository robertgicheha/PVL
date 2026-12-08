<template>
  <div>
    <BlogArticle :key="post.slug" :post="post" :extras="extras" />

    <!-- ═══════════════ RELATED ARTICLES ═══════════════ -->
    <section v-if="post.related.length" class="st-light">
      <div class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-6 md:py-16">
        <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 class="st-title">Related posts</h2>
          <router-link to="/blog" class="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">All articles <Icon name="arrow" class="size-4" /></router-link>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <router-link v-for="p in post.related" :key="p.slug" :to="`/blog/${p.slug}`" class="group flex flex-col overflow-hidden border border-border bg-card transition hover:-translate-y-1 hover:shadow-lg">
            <div class="aspect-[16/10] overflow-hidden bg-muted">
              <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" alt="" width="640" height="400" loading="lazy" decoding="async" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
            </div>
            <div class="p-5">
              <p class="text-[11px] font-bold uppercase tracking-wider text-primary">{{ p.category }}</p>
              <h3 class="mt-2 text-base font-semibold leading-snug text-foreground group-hover:text-primary">{{ p.title }}</h3>
              <p class="mt-2 text-xs text-muted-foreground">{{ formatDate(p.publish_at) }}</p>
            </div>
          </router-link>
        </div>
      </div>
    </section>

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <section class="st-navy">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-6">
        <div>
          <h2 class="text-2xl font-semibold text-white">Ready to talk about your project?</h2>
          <p class="mt-2 text-sm text-blue-100">Tell us what you want to build, repair or protect.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <router-link to="/get-a-quote" class="st-btn">Get a Quote</router-link>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like to discuss a project.')" target="_blank" rel="noopener" class="st-btn-light">WhatsApp us</a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// ONE ARTICLE: the single-post layout (components/BlogArticle.vue) with its sidebar, then related posts.
// The words and photo come from Dashboard > Blog; comments are approved in Dashboard > Blog > Blog comments.
import { useRoute } from 'vue-router';
import { useApi, useContent, useSite, whatsappLink, imageSet, formatDate } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';
import { useRuntimeConfig } from '../../composables/nuxt-compat.js';

const route = useRoute();
const post = await useContent(`/api/public/posts/${encodeURIComponent(route.params.slug as string)}`);
const { data: extras } = await useApi('/api/public/blog-extras'); // the sidebar; the article shows without it if it fails
const { data: site } = await useSite();
const base = useRuntimeConfig().public.siteUrl;
const crumbs = [['Blog', '/blog'], [post.value.title, route.path]];

usePageSeo({
  canonical: post.value.canonical_url,
  noindex: Boolean(post.value.noindex),
  title: post.value.seo_title || post.value.title,
  description: post.value.seo_description || post.value.excerpt,
  image: post.value.og_image || post.value.image,
  type: 'article',
  crumbs,
  schema: [{
    '@type': 'Article',
    headline: post.value.title.slice(0, 110),
    datePublished: post.value.publish_at,
    dateModified: post.value.updated_at,
    image: post.value.image ? base + post.value.image : undefined,
    author: post.value.author
      ? { '@type': 'Person', name: post.value.author.name, jobTitle: post.value.author.role }
      : { '@id': `${base}/#business` },
    publisher: { '@id': `${base}/#business` },
    mainEntityOfPage: base + route.path,
    commentCount: post.value.comments?.length || 0,
  }],
});
</script>
