<template>
  <div>
    <!-- ═══════════════ PAGE HERO ═══════════════ -->
    <section class="relative overflow-hidden border-b border-border bg-background">
      <img v-if="banner?.image" :src="banner?.image" :srcset="imageSet(banner?.image)" sizes="100vw" :alt="banner?.alt || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 h-full w-full object-cover lg:w-2/3" />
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
        <span v-if="banner?.eyebrow" class="inline-flex text-[11px] font-bold tracking-[0.12em] uppercase text-primary mb-4">{{ banner?.eyebrow }}</span>
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">Sitemap</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">Find any page on the site.</p>
      </div>
    </section>
    <!-- ═══════════════ ALL PAGES ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl grid gap-10 md:grid-cols-2 lg:grid-cols-3">
        <nav aria-labelledby="sm-main"><h2 id="sm-main" class="text-lg">Main pages</h2>
          <ul class="mt-4 space-y-2 text-sm"><li v-for="[label, to] in main" :key="to"><RouterLink class="link" :to="to">{{ label }}</RouterLink></li></ul>
          <ul v-if="extra.length" class="mt-2 space-y-2 text-sm"><li v-for="e in extra" :key="e.path"><RouterLink class="link" :to="e.path">{{ titleOf(e.path) }}</RouterLink></li></ul>
        </nav>
        <nav aria-labelledby="sm-serv"><h2 id="sm-serv" class="text-lg">Services</h2>
          <ul class="mt-4 space-y-2 text-sm"><li v-for="s in site.services" :key="s.slug"><RouterLink class="link" :to="`/services/${s.slug}`">{{ s.title }}</RouterLink></li></ul>
          <h2 class="mt-8 text-lg">Industries</h2>
          <ul class="mt-4 space-y-2 text-sm"><li v-for="i in site.industries" :key="i.slug"><RouterLink class="link" :to="`/industries/${i.slug}`">{{ i.title }}</RouterLink></li></ul>
          <h2 class="mt-8 text-lg">Locations</h2>
          <ul class="mt-4 space-y-2 text-sm"><li v-for="l in site.locations" :key="l.slug"><RouterLink class="link" :to="`/locations/${l.slug}`">{{ l.title }}</RouterLink></li></ul>
        </nav>
        <nav aria-labelledby="sm-proj"><h2 id="sm-proj" class="text-lg">Previous projects</h2>
          <ul class="mt-4 space-y-2 text-sm"><li v-for="p in projects" :key="p.path"><RouterLink class="link" :to="p.path">{{ titleOf(p.path) }}</RouterLink></li></ul>
        </nav>
        <nav aria-labelledby="sm-blog" class="md:col-span-2 lg:col-span-3"><h2 id="sm-blog" class="text-lg">Blog</h2>
          <ul class="mt-4 grid gap-2 text-sm sm:grid-cols-2"><li v-for="p in posts" :key="p.path"><RouterLink class="link" :to="p.path">{{ p.title || titleOf(p.path) }}</RouterLink></li></ul>
        </nav>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// HUMAN-READABLE SITEMAP.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';

// Human-readable sitemap. Lists are read live, so new CMS pages appear without any change here.
const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const items = await useContent('/api/public/sitemap');
const crumbs = [['Sitemap', '/sitemap']];
usePageSeo({ title: 'Sitemap | Pawil Ventures', description: 'Every page on the Pawil Ventures website: services, industries, projects, blog and company information.', crumbs });

const posts = computed(() => items.value.filter((i) => i.path.startsWith('/blog/')));
const projects = computed(() => items.value.filter((i) => i.path.startsWith('/projects/')));
const extra = computed(() => items.value.filter((i) => i.path.startsWith('/p/')));
const titleOf = (path: string) => path.split('/').pop().replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const main = computed(() => [
  ['Home', '/'], ['About us', '/about'], ['Why choose us', '/why-choose-us'], ['Industries we serve', '/industries'],
  ['What we offer', '/services'], ['Previous projects', '/projects'], ['Testimonials', '/testimonials'],
  ['FAQs', '/faq'], ['Blog', '/blog'], ['Contact', '/contact'], ['Get a quote', '/get-a-quote'],
  ['Book a visit', '/book-a-visit'], ['Cost estimator', '/cost-estimator'],
  ...(site.value.counts.team ? [['Our team', '/team']] : []),
  ['Privacy policy', '/privacy'], ['Terms of use', '/terms'],
]);
</script>
