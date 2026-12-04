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
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">Our team</h1>
      </div>
    </section>
    <!-- ═══════════════ TEAM MEMBERS ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl">
        <h2 class="sr-only">Team members</h2>
        <div v-if="team.length">
          <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div v-for="m in team" :key="m.slug" class="rounded-2xl bg-card border border-border shadow-sm p-6">
              <img v-if="m.photo" :src="m.photo" :alt="m.name" class="aspect-square w-full rounded-2xl object-cover" loading="lazy" />
              <h3 class="mt-4 text-lg font-bold text-foreground">{{ m.name }}</h3>
              <p class="text-sm font-semibold text-primary">{{ m.role }}</p>
              <p class="mt-2 text-sm text-muted-foreground">{{ m.bio }}</p>
            </div>
          </div>
        </div>
        <p v-else class="rounded-2xl bg-card border border-border shadow-sm p-8 text-center text-foreground">Team profiles are coming soon.</p>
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
// TEAM PAGE. People are managed in Dashboard > Team.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';

const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const team = await useContent('/api/public/team');
const crumbs = [['Our team', '/team']];
usePageSeo({ title: 'Our Team | Pawil Ventures', description: 'Meet the people behind Pawil Ventures projects.', crumbs, noindex: !team.value.length });
</script>
