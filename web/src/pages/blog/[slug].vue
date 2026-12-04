<template>
  <div>
    <!-- ═══════════════ ARTICLE HEADER ═══════════════ -->
    <header class="bg-background pt-10 md:pt-14">
      <div class="mx-auto max-w-3xl px-6 text-center">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-muted-foreground">
          <router-link to="/" class="hover:underline">Home</router-link> / <router-link to="/blog" class="hover:underline">Blog</router-link> / <span aria-current="page">{{ post.category || 'Article' }}</span>
        </nav>
        <router-link v-if="post.category" :to="{ path: '/blog', query: { category: post.category } }" class="inline-block rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-primary uppercase">{{ post.category }}</router-link>
        <h1 class="mt-4 text-3xl font-bold leading-[1.15] tracking-tight text-foreground md:text-[2.75rem]">{{ post.title }}</h1>
        <p v-if="post.excerpt" class="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">{{ post.excerpt }}</p>
        <div class="mt-6 flex items-center justify-center gap-3 text-left">
          <img v-if="post.author?.photo" :src="post.author.photo" alt="" class="size-11 rounded-full object-cover" />
          <span v-else class="grid size-11 place-items-center rounded-full bg-primary text-sm font-bold text-white">{{ (post.author?.name || 'Pawil').charAt(0) }}</span>
          <p class="text-xs text-muted-foreground"><span class="block text-sm font-semibold text-foreground">{{ post.author?.name || 'Pawil Ventures' }}</span><time :datetime="post.publish_at">{{ formatDate(post.publish_at) }}</time> · {{ minutes }} min read</p>
        </div>
      </div>
      <figure v-if="post.image" class="mx-auto mt-9 max-w-5xl px-6">
        <img :src="post.image" :srcset="imageSet(post.image)" sizes="(min-width: 1024px) 976px, 100vw" :alt="post.image_alt" width="1280" height="720" fetchpriority="high" class="aspect-video w-full rounded-xl object-cover" />
      </figure>
    </header>
    <!-- ═══════════════ ARTICLE ═══════════════ -->
    <section class="bg-background py-10 md:py-14">
      <div class="mx-auto grid max-w-5xl gap-10 px-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside class="hidden lg:block">
          <div class="sticky top-28 space-y-6 text-sm">
            <nav v-if="article.contents.length > 1" aria-label="In this article">
              <p class="mb-3 text-[11px] font-bold tracking-[0.12em] text-muted-foreground uppercase">In this article</p>
              <ul class="space-y-2 border-l border-border">
                <li v-for="part in article.contents" :key="part.id"><a :href="`#${part.id}`" class="-ml-px block border-l-2 border-transparent pl-3 text-muted-foreground hover:border-primary hover:text-foreground">{{ part.title }}</a></li>
              </ul>
            </nav>
            <div>
              <p class="mb-2 text-[11px] font-bold tracking-[0.12em] text-muted-foreground uppercase">Share</p>
              <div class="flex gap-2">
                <a v-for="[label, href] in shares" :key="label" :href="href" target="_blank" rel="noopener" class="rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary">{{ label }}</a>
              </div>
            </div>
          </div>
        </aside>
        <article class="min-w-0 max-w-[42rem]">
          <div class="prose-pv article-body" v-html="article.html"></div>

          <!-- Every post links to its service page (audit issue 14). -->
          <aside v-if="post.service" class="mt-10 rounded-xl border border-border bg-muted/50 p-6">
            <p class="text-[11px] font-bold tracking-[0.12em] text-primary uppercase">Related service</p>
            <h2 class="mt-2 text-xl font-bold text-foreground">{{ post.service.title }}</h2>
            <p class="mt-2 text-sm text-muted-foreground">{{ post.service.excerpt }}</p>
            <router-link :to="`/services/${post.service.slug}`" class="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">See {{ post.service.title }} <Icon name="arrow" class="size-4" /></router-link>
          </aside>
          <ul v-if="tags.length" class="mt-8 flex flex-wrap gap-2" aria-label="Tags">
            <li v-for="tag in tags" :key="tag"><router-link :to="{ path: '/blog', query: { tag } }" class="inline-block rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground hover:text-primary">#{{ tag }}</router-link></li>
          </ul>
          <div class="mt-6 flex flex-wrap gap-2 lg:hidden"><a v-for="[label, href] in shares" :key="label" :href="href" target="_blank" rel="noopener" class="rounded-md border border-border px-3 py-2 text-xs font-semibold text-foreground">{{ label }}</a></div>
          <div v-if="post.author" class="mt-8 flex gap-4 border-t border-border pt-6">
            <img v-if="post.author.photo" :src="post.author.photo" alt="" class="size-14 rounded-full object-cover" loading="lazy" />
            <div><p class="text-sm font-bold text-foreground">{{ post.author.name }}</p><p class="text-xs text-primary">{{ post.author.role }}</p><p class="mt-1 text-sm text-muted-foreground">{{ post.author.bio }}</p></div>
          </div>
        </article>
      </div>
    </section>
    <!-- ═══════════════ RELATED ARTICLES ═══════════════ -->
    <section v-if="post.related.length" class="py-16 md:py-24 bg-muted/40">
      <div class="container mx-auto px-6 max-w-6xl">
        <div class="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p class="text-primary text-xs font-semibold tracking-widest uppercase mb-3">Keep reading</p>
            <h2 class="text-2xl md:text-3xl font-bold text-foreground leading-tight tracking-tight">Related articles</h2>
          </div>
          <router-link to="/blog" class="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4 shrink-0">View all articles <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <router-link v-for="p in post.related" :key="p.slug" :to="`/blog/${p.slug}`" class="group block rounded-2xl bg-card border border-border shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <div class="aspect-[4/3] bg-muted overflow-hidden">
              <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" :alt="''" width="640" height="480" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div class="p-5">
                <p class="text-xs font-semibold text-primary mb-2">{{ p.category }} · {{ formatDate(p.publish_at) }}</p>
                <h3 class="text-base font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">{{ p.title }}</h3>
                <p class="text-muted-foreground text-sm leading-relaxed line-clamp-3">{{ p.excerpt }}</p>
            </div>
          </router-link>
        </div>
      </div>
    </section>
    <!-- ═══════════════ FINAL CTA ═══════════════ -->
    <section class="border-t border-border bg-muted/50">
      <div class="text-center px-6 py-12">
        <h2 class="text-2xl font-bold text-foreground leading-tight tracking-tight mb-2">Ready to talk about your project?</h2>
        <p class="text-sm text-muted-foreground leading-relaxed mb-6 max-w-xl mx-auto">Tell us what you want to build, repair or protect.</p>
        <div class="flex flex-wrap items-center justify-center gap-4">
          <router-link to="/get-a-quote" class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50">Get a Quote <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like to discuss a project.')" target="_blank" rel="noopener" class="inline-flex items-center px-7 py-3 border border-primary text-primary text-sm font-semibold rounded-md hover:bg-primary hover:text-white transition-all">WhatsApp us</a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// ONE ARTICLE. The words and photo come from Dashboard > Blog.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet, formatDate } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';
import { useRuntimeConfig } from '../../composables/nuxt-compat.js';

const route = useRoute();
const post = await useContent(`/api/public/posts/${encodeURIComponent(route.params.slug as string)}`);
const { data: site } = await useSite();
const banner = computed(() => null);
const base = useRuntimeConfig().public.siteUrl;
const crumbs = [['Blog', '/blog'], [post.value.title, route.path]];
const tags = computed(() => (post.value.tags || '').split(',').map((t: string) => t.trim()).filter(Boolean));
const minutes = computed(() => Math.max(1, Math.round(post.value.body.replace(/<[^>]+>/g, ' ').split(/\s+/).length / 220)));

// Each subheading gets an anchor, for the list of contents.
const article = computed(() => {
  const contents: { id: string; title: string }[] = [];
  const html = String(post.value.body || '').replace(/<h2>([\s\S]*?)<\/h2>/g, (_: string, inner: string) => {
    const id = `part-${contents.length + 1}`;
    contents.push({ id, title: inner.replace(/<[^>]+>/g, '') });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html, contents };
});
const link = encodeURIComponent(base + route.path);
const shares = [
  ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(post.value.title)}%20${link}`],
  ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${link}`],
  ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${link}`],
];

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
  }],
});
</script>
