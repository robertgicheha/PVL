<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <AboutHero :title="page.title" :excerpt="page.excerpt" :image="heroImage" :image-alt="page.hero_image_alt || ''" :crumbs="crumbs" :button="{ label: page.cta_label || 'Read the reviews', to: page.cta_url || '#more' }" />

    <!-- ═══════════════ THREE CARDS (overlapping the hero) ═══════════════ -->
    <AboutCards :cards="cards" />

    <!-- ═══════════════ REVIEWS ═══════════════ -->
    <section id="more" class="st-light scroll-mt-20">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 class="st-title">In our clients' words</h2>
            <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Reviews are published as written. Where a review came from Google, it says so under the name.</p>
          </div>
          <div v-if="rating" class="flex items-center gap-3 border border-border bg-card px-5 py-3">
            <span class="text-3xl font-semibold text-primary tabular-nums">{{ rating.value }}</span>
            <span class="text-xs text-muted-foreground"><span class="flex text-amber-500" aria-hidden="true"><Icon v-for="n in 5" :key="n" name="star" class="size-3.5" /></span>{{ rating.count }} Google reviews</span>
          </div>
        </div>
        <div v-if="items.length" class="mt-9 columns-1 gap-6 sm:columns-2 lg:columns-3">
          <figure v-for="t in items" :key="t.name + t.quote.slice(0, 20)" class="mb-6 break-inside-avoid border border-border bg-card p-6 shadow-sm">
            <Icon name="quote" class="size-7 text-primary" />
            <blockquote class="mt-3 text-sm leading-relaxed text-foreground">{{ t.quote }}</blockquote>
            <figcaption class="mt-5 flex items-center gap-3 border-t border-border pt-4">
              <span class="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--st-navy)] text-sm font-semibold uppercase text-white">{{ t.name.slice(0, 1) }}</span>
              <span><span class="block text-sm font-semibold capitalize text-foreground">{{ t.name }}</span><span class="block text-xs text-muted-foreground">{{ t.source }}</span></span>
            </figcaption>
          </figure>
        </div>
        <p v-else class="mt-9 border border-border bg-card p-8 text-center text-foreground">Reviews will appear here soon.</p>
      </div>
    </section>

    <!-- ═══════════════ LEAVE A REVIEW ═══════════════ -->
    <section class="st-navy">
      <div class="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-14 md:py-16 lg:grid-cols-2">
        <div>
          <h2 class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Worked with us? Tell others how it went</h2>
          <p class="mt-4 max-w-lg text-sm leading-relaxed text-blue-100">A short review helps other home owners and businesses in Kenya choose a contractor with confidence. It also tells us what to keep doing and what to improve.</p>
          <div class="mt-7 flex flex-wrap gap-3">
            <a v-if="site.googleReviewUrl" :href="site.googleReviewUrl" target="_blank" rel="noopener" class="st-btn">Leave a Google review</a>
            <router-link to="/contact" class="st-btn-light">Send us feedback</router-link>
          </div>
        </div>
        <ul class="grid gap-4 sm:grid-cols-2">
          <li v-for="b in blocks.why?.slice(0, 4) || []" :key="b.title" class="st-card p-5">
            <Icon :name="b.icon || 'check'" class="size-7 text-white" />
            <h3 class="mt-3 text-sm font-semibold text-white">{{ b.title }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-blue-100 line-clamp-3">{{ b.text }}</p>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════ FIGURES ═══════════════ -->
    <AboutFigures />

    <!-- ═══════════════ PAGE TEXT (Dashboard > Pages > Testimonials) ═══════════════ -->
    <AboutText :page="page" heading="What clients value in our work" :image="photo(7).image" :image-alt="photo(7).alt" tone="white" />

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <AboutCta title="Ready to become our next review?" text="Tell us what you want to build, repair or protect." />
  </div>
</template>

<script setup lang="ts">
// TESTIMONIALS PAGE. About-page layout. Words: Dashboard > Pages > Testimonials. Reviews: Dashboard > Testimonials.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, usePage, useSite, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { usePagePhotos } from '../composables/usePagePhotos.js';

const { data: site } = await useSite();
const route = useRoute();
const page = await usePage('testimonials', { title: 'What our clients say' });
const items = await useContent('/api/public/testimonials');
const blocks = await useContent('/api/public/blocks');
const { photo } = await usePagePhotos();
const crumbs = [[page.value.title, route.path]];
usePageSeo({ title: page.value.seo_title || page.value.title, description: page.value.seo_description || page.value.excerpt, image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs });

const heroImage = computed(() => page.value.hero_image || photo(2).image);
const rating = computed(() => {
  const r = (site.value as any).ratings;
  return r?.value && r?.count ? r : null;
});
const cards = computed(() => [
  { title: 'Completed projects', text: 'See the homes, shops, offices and industrial buildings behind these reviews, with photos from each site.', image: photo(0).image, icon: 'building', to: '/projects', label: 'View projects' },
  { title: 'Why clients choose us', text: 'One accountable team, a written scope before work starts and clear communication from the first visit to handover.', image: photo(1).image, icon: 'check', to: '/why-choose-us', label: 'Discover more' },
  { title: 'Book a site visit', text: 'Meet our team at your plot or premises. We look at the site, listen to your plans and explain the next steps.', image: photo(4).image, icon: 'calendar', to: '/book-a-visit', label: 'Book a visit' },
]);
</script>
