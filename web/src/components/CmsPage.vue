<template>
  <div>
    <!-- ═══════════════ PAGE HERO ═══════════════ -->
    <section class="relative overflow-hidden border-b border-border bg-background">
      <img v-if="page.hero_image" :src="page.hero_image" :srcset="imageSet(page.hero_image)" sizes="100vw" :alt="page.hero_image_alt || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 h-full w-full object-cover lg:w-2/3" />
      <div class="hero-fade-x absolute inset-0"></div>
      <div class="hero-fade-y absolute inset-0"></div>
      <div class="relative container mx-auto px-6 max-w-6xl py-12 md:py-20">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-muted-foreground">
          <ol class="flex flex-wrap gap-2">
            <li><router-link to="/" class="hover:underline underline-offset-2">Home</router-link> /</li>
            <li v-for="([name, to], i) in crumbs" :key="to">
              <router-link v-if="i < crumbs.length - 1" :to="to" class="hover:underline underline-offset-2">{{ name }} /</router-link>
              <span v-else aria-current="page" class="font-semibold text-foreground">{{ name }}</span>
            </li>
          </ol>
        </nav>
        <span class="inline-flex text-[11px] font-bold tracking-[0.12em] uppercase text-primary mb-4">{{ page.eyebrow || page.title }}</span>
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">{{ page.title }}</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">{{ page.excerpt }}</p>
        <router-link v-if="page.cta_label && page.cta_url" :to="page.cta_url" class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50 mt-8">{{ page.cta_label }} <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
      </div>
    </section>
    <!-- ═══════════════ PAGE TEXT ═══════════════ -->
    <!-- Short page: lead text and cards -->
    <BuiltPage v-if="page.builder_html" :html="page.builder_html" />

    <!-- Short page: lead text and cards -->
    <section v-else-if="page.body && layout.cards" class="container mx-auto px-6 max-w-6xl py-16 md:py-24">
      <div v-if="layout.intro" class="prose-pv max-w-none text-lg [&>p:first-child]:mt-0 [&>p:first-child]:text-xl [&>p:first-child]:font-semibold [&>p:first-child]:text-ink" v-html="layout.intro" />
      <div class="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <article v-for="part in layout.parts" :key="part.id" class="rounded-2xl bg-card border border-border shadow-sm p-6 sm:p-7">
          <div class="prose-pv [&>h2]:mt-0 [&>h2]:border-b [&>h2]:border-line [&>h2]:pb-3 [&>h2]:text-xl" v-html="part.html" />
        </article>
      </div>
    </section>

    <!-- Long page: contents beside the text -->
    <section v-else-if="page.body" class="container mx-auto px-6 max-w-6xl py-16 md:py-24 grid gap-8 lg:grid-cols-[17rem_1fr] lg:gap-10">
      <aside class="self-start lg:sticky lg:top-24">
        <nav v-if="layout.parts.length > 1" aria-label="On this page" class="rounded-2xl bg-card border border-border shadow-sm p-5">
          <h2 class="text-sm tracking-wide uppercase">On this page</h2>
          <ol class="mt-3 space-y-2 text-sm">
            <li v-for="part in layout.parts" :key="part.id"><a :href="`#${part.id}`" class="text-ink-soft hover:text-brand-700">{{ part.title }}</a></li>
          </ol>
        </nav>
        <div class="rounded-2xl bg-card border border-border shadow-sm mt-5 p-5 text-sm">
          <p class="font-semibold">Questions about this page?</p>
          <RouterLink to="/contact" class="link mt-2">Contact us <Icon name="arrow" class="size-4" /></RouterLink>
        </div>
      </aside>
      <article class="rounded-2xl bg-card border border-border shadow-sm p-6 sm:p-10">
        <div class="prose-pv max-w-none [&>:first-child]:mt-0" v-html="page.body" />
      </article>
    </section>
  </div>
</template>

<script setup lang="ts">
// TEXT PAGES (privacy, terms and pages added in the dashboard). Words come from Dashboard > Pages.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';

// A page whose words come from Dashboard > Pages. The banner is the page header. Below it the text
// fills the full width: short pages become a lead paragraph and a row of cards (one per heading),
// long pages (privacy, terms) get a contents list beside the text.
const props = defineProps<{ slug: string }>();
const route = useRoute();
const page = await useContent(`/api/public/pages/${encodeURIComponent(props.slug)}`);
const crumbs = [[page.value.title, route.path]];
usePageSeo({ title: page.value.seo_title || page.value.title, description: page.value.seo_description || page.value.excerpt, image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs });

const layout = computed(() => {
  const body: string = page.value.body || '';
  const first = body.search(/<h2/i);
  const intro = first === -1 ? body : body.slice(0, first);
  const parts = (first === -1 ? [] : body.slice(first).split(/(?=<h2)/i)).filter(Boolean).map((html, i) => ({
    id: `part-${i + 1}`,
    title: (html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || '').replace(/<[^>]+>/g, ''),
    html: html.replace(/<h2/i, `<h2 id="part-${i + 1}"`),
  }));
  return { intro, parts, cards: parts.length >= 2 && parts.length <= 6 && body.length < 4500 };
});
const { data: site } = await useSite();
const banner = computed(() => null);
</script>
