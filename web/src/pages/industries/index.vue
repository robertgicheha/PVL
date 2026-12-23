<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <AboutHero :title="page.title" :excerpt="page.excerpt" :image="heroImage" :image-alt="page.hero_image_alt || ''" :crumbs="crumbs" :button="{ label: page.cta_label || 'See the industries', to: page.cta_url || '#more' }" />

    <!-- ═══════════════ THREE INDUSTRY CARDS (overlapping the hero) ═══════════════ -->
    <AboutCards :cards="cards" />

    <!-- ═══════════════ EVERY INDUSTRY ═══════════════ -->
    <section id="more" class="st-light scroll-mt-20">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 class="st-title">Every sector we build for</h2>
            <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Each sector has its own rules, budgets and ways of using a building. Choose yours to see the services, projects and questions that matter to it.</p>
          </div>
          <router-link to="/services" class="st-btn">Our services</router-link>
        </div>
        <ul class="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="(i, n) in items" :key="i.slug">
            <router-link :to="`/industries/${i.slug}`" class="group flex h-full flex-col border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
              <div class="aspect-[16/10] overflow-hidden bg-muted"><img :src="i.image || photo(n + 3).image" :srcset="imageSet(i.image || photo(n + 3).image)" sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" :alt="i.image_alt || ''" width="640" height="400" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
              <div class="flex grow flex-col p-5">
                <div class="flex items-start justify-between gap-4">
                  <h3 class="text-base font-semibold leading-snug text-foreground group-hover:text-primary">{{ i.title }}</h3>
                  <Icon :name="i.icon || 'building'" class="size-7 shrink-0 text-primary" />
                </div>
                <p class="mt-2 grow text-sm leading-relaxed text-muted-foreground line-clamp-3">{{ i.excerpt }}</p>
                <span class="mt-4 inline-flex items-center gap-2 text-xs font-bold text-primary">Read more <Icon name="arrow" class="size-4" /></span>
              </div>
            </router-link>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════ FEATURED PROJECTS ═══════════════ -->
    <section v-if="featured.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <div class="flex flex-wrap items-center gap-x-10 gap-y-3">
          <h2 class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Work across these sectors</h2>
          <p class="max-w-lg grow basis-72 text-xs leading-relaxed text-blue-100">Homes, shops, offices and industrial buildings from our portfolio. Proposed designs are labelled.</p>
          <router-link to="/projects" class="inline-flex items-center gap-2 text-xs font-bold text-white hover:underline">View all projects <Icon name="arrow" class="size-4" /></router-link>
        </div>
        <ul class="mt-9 grid gap-6 md:grid-cols-3">
          <li v-for="p in featured" :key="p.slug">
            <router-link :to="`/${p.slug}`" class="st-card group flex h-full flex-col">
              <div class="aspect-[16/10] overflow-hidden"><img :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 768px) 360px, 100vw" :alt="p.image_alt || p.title" width="640" height="400" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
              <div class="flex grow items-end justify-between gap-4 p-5">
                <span>
                  <span class="block text-base font-semibold leading-snug text-white line-clamp-2">{{ p.title }}</span>
                  <span class="mt-2 block text-xs text-blue-100">{{ p.category }}<template v-if="p.county"> · {{ p.county }}</template><template v-if="p.project_status === 'proposed'"> · Proposed design</template></span>
                </span>
                <span class="grid size-9 shrink-0 place-items-center rounded-full border border-white/70 text-white"><Icon name="arrow" class="size-4" /></span>
              </div>
            </router-link>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════ FIGURES ═══════════════ -->
    <AboutFigures />

    <!-- ═══════════════ PAGE TEXT (Dashboard > Pages > Industries) ═══════════════ -->
    <AboutText :page="page" heading="How we work with each sector" :image="photo(6).image" :image-alt="photo(6).alt" tone="white" />

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <AboutCta title="Not sure which sector your project fits?" text="Tell us what you want to build and we will point you to the right team." />

    <!-- ═══════════════ COMPANY PROFILE: TURN THE PAGES, DOWNLOAD OR SHARE ═══════════════ -->
    <CompanyProfileBook heading="Our company profile, page by page" light />
  </div>
</template>

<script setup lang="ts">
// INDUSTRIES PAGE. About-page layout. Words: Dashboard > Pages > Industries. Industries: Dashboard > Industries we serve.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, usePage, imageSet } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';
import { usePagePhotos } from '../../composables/usePagePhotos.js';

const route = useRoute();
const page = await usePage('industries', { title: 'Industries we serve' });
const items = await useContent('/api/public/industries');
const { photo, pictured } = await usePagePhotos();
const crumbs = [[page.value.title, route.path]];
usePageSeo({ title: page.value.seo_title || page.value.title, description: page.value.seo_description || page.value.excerpt, image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs });

const heroImage = computed(() => page.value.hero_image || photo(1).image);
const cards = computed(() => (items.value as any[]).slice(0, 3).map((i, n) => ({
  title: i.title, text: i.excerpt, image: i.image || photo(n).image, icon: i.icon || 'building', to: `/industries/${i.slug}`,
})));
const featured = computed(() => pictured.value.slice(3, 6));
</script>
