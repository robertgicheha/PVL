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
    <!-- ═══════════════ REVIEWS ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl">
        <h2 class="sr-only">Reviews</h2>
        <div v-if="items.length">
          <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <figure v-for="t in items" :key="t.name" class="flex flex-col rounded-2xl bg-card border border-border shadow-sm p-6">
              <Icon name="quote" class="w-8 h-8 text-primary" />
              <blockquote class="mt-3 grow text-sm leading-relaxed text-foreground">{{ t.quote }}</blockquote>
              <figcaption class="mt-5 pt-4 border-t border-border text-sm font-semibold text-foreground">{{ t.name }}
                <span class="block text-xs font-medium text-muted-foreground">{{ t.source }}</span>
              </figcaption>
            </figure>
          </div>
        </div>
        <p v-else class="rounded-2xl bg-card border border-border shadow-sm p-8 text-center text-foreground">Reviews will appear here soon.</p>
        <a v-if="site.googleReviewUrl" :href="site.googleReviewUrl" class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50 mt-10" target="_blank" rel="noopener">Leave a Google review</a>
      </div>
    </section>
    <!-- ═══════════════ PAGE TEXT (from Dashboard > Pages) ═══════════════ -->
    <BuiltPage v-if="page.builder_html" :html="page.builder_html" />
    <section v-else-if="page.body" class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl">
        <div v-if="text.intro" class="prose-pv max-w-none text-lg" v-html="text.intro"></div>
        <div v-if="text.parts.length" class="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <article v-for="(part, i) in text.parts" :key="i" class="rounded-2xl bg-card border border-border shadow-sm p-6">
            <div class="prose-pv [&>h2]:mt-0 [&>h2]:border-b [&>h2]:border-line [&>h2]:pb-3 [&>h2]:text-xl" v-html="part"></div>
          </article>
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
// TESTIMONIALS PAGE. Edit the sections in the template above.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';

const { data: site } = await useSite();
const banner = computed(() => null);
const route = useRoute();
const page = await useContent('/api/public/pages/testimonials');
const crumbs = [[page.value.title, route.path]];
usePageSeo({ title: page.value.seo_title || page.value.title, description: page.value.seo_description || page.value.excerpt, image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs });

// The page text is split at each <h2>: the opening paragraphs, then one card per heading.
const text = computed(() => {
  const [intro = '', ...parts] = String(page.value.body || '').split(/(?=<h2)/i);
  return /^\s*<h2/i.test(intro) ? { intro: '', parts: [intro, ...parts] } : { intro, parts };
});
const items = await useContent('/api/public/testimonials');
</script>
