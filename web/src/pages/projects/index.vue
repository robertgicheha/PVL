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
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">Our construction projects</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">Construction work, current projects and proposed designs from our portfolio. Proposed designs are labelled.</p>
      </div>
    </section>
    <!-- ═══════════════ FILTERS AND PROJECT CARDS ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl">
        <h2 class="sr-only">Project list</h2>
        <form class="grid max-w-xl gap-4 sm:grid-cols-2" @submit.prevent>
          <FormField label="Service" as="select" :options="data?.categories || []" :model-value="query.category" @update:model-value="filter('category', $event)" />
          <FormField label="County" as="select" :options="data?.counties || []" :model-value="query.county" @update:model-value="filter('county', $event)" />
        </form>
        <p class="mt-4 mb-6 text-sm text-muted-foreground" role="status">{{ data?.items.length || 0 }} projects</p>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <router-link v-for="p in data?.items" :key="p.slug" :to="`/projects/${p.slug}`" class="group block rounded-2xl bg-card border border-border shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <div class="aspect-[4/3] bg-muted overflow-hidden">
              <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" :alt="p.image_alt || p.title" width="640" height="480" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div class="p-5">
                <p class="text-xs font-semibold text-primary mb-2">{{ p.category }}<template v-if="p.county"> · {{ p.county }}</template><template v-if="p.project_status === 'proposed'"> · Proposed design</template><template v-else-if="p.project_status === 'ongoing'"> · Ongoing</template></p>
                <h3 class="text-base font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">{{ p.title }}</h3>
            </div>
          </router-link>
        </div>
        <p v-if="data && !data.items.length" class="rounded-2xl bg-card border border-border shadow-sm p-8 text-center text-foreground">No projects match those filters. <router-link to="/projects" class="font-semibold text-primary">Clear filters</router-link></p>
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
// PROJECTS LIST with service and county filters.
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useApi, useSite, whatsappLink, imageSet } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';

const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const router = useRouter();
const query = computed(() => ({ category: route.query.category || '', county: route.query.county || '' }));
const { data } = await useApi('/api/public/projects', { query });
const filter = (key: string, value: string) => router.push({ query: { ...route.query, [key]: value || undefined } });
const crumbs = [['Projects', '/projects']];
usePageSeo({ title: 'Construction Projects in Kenya | Pawil Ventures', description: 'Homes, shop fit-outs, industrial renovations and waterproofing projects by Pawil Ventures. Filter by service and county.', crumbs });
</script>
