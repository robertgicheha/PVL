<template>
  <div class="st-page">
    <!-- ═══════════════ HERO: the About-page treatment ═══════════════ -->
    <AboutHero
      :title="industry.title"
      :excerpt="industry.excerpt"
      :image="industry.image"
      :image-alt="industry.image_alt || ''"
      :crumbs="crumbs"
      eyebrow="Industries we serve"
      :button="{ label: 'Get a free quote', to: '/get-a-quote' }"
      :overlap="false"
    />

    <!-- ═══════════════ ABOUT THIS INDUSTRY (About-page text layout) ═══════════════ -->
    <AboutText :page="industry" heading="About this industry" :image="photo(3).image" :image-alt="photo(3).alt" tone="white" />

    <!-- ═══════════════ OTHER INDUSTRIES (About-page project cards) ═══════════════ -->
    <section v-if="industry.others.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <div class="flex flex-wrap items-center gap-x-10 gap-y-3">
          <h2 class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Other industries</h2>
          <p class="max-w-lg grow basis-72 text-xs leading-relaxed text-blue-100">Every sector has its own rules, budgets and ways of using a building. See where else we work.</p>
          <router-link to="/industries" class="inline-flex items-center gap-2 text-xs font-bold text-white hover:underline">View all industries <Icon name="arrow" class="size-4" /></router-link>
        </div>
        <ul class="mt-9 grid gap-6 md:grid-cols-3">
          <li v-for="i in industry.others" :key="i.slug">
            <router-link :to="`/industries/${i.slug}`" class="st-card group flex h-full flex-col">
              <div class="aspect-[16/10] overflow-hidden">
                <img v-if="i.image" :src="i.image" :srcset="imageSet(i.image)" sizes="(min-width: 768px) 360px, 100vw" :alt="i.image_alt || i.title" width="640" height="400" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </div>
              <div class="flex grow items-end justify-between gap-4 p-5">
                <span class="min-w-0">
                  <span class="block text-base font-semibold leading-snug text-white line-clamp-2">{{ i.title }}</span>
                  <span class="mt-2 block text-xs leading-relaxed text-blue-100 line-clamp-2">{{ i.excerpt }}</span>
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

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <AboutCta title="Planning something in this sector?" text="Tell us what you want to build, repair or protect." />

    <!-- ═══════════════ COMPANY PROFILE: TURN THE PAGES, DOWNLOAD OR SHARE ═══════════════ -->
    <CompanyProfileBook heading="Our company profile, page by page" light />
  </div>
</template>

<script setup lang="ts">
// ONE INDUSTRY. The words and photo come from Dashboard > Industries, laid out like the About page.
import { useRoute } from 'vue-router';
import { useContent } from '../../composables/useSite.js';
import { usePagePhotos } from '../../composables/usePagePhotos.js';
import { usePageSeo } from '../../composables/useSeo.js';
import AboutHero from '../../components/about/AboutHero.vue';
import AboutText from '../../components/about/AboutText.vue';
import AboutFigures from '../../components/about/AboutFigures.vue';
import AboutCta from '../../components/about/AboutCta.vue';
import CompanyProfileBook from '../../components/CompanyProfileBook.vue';

const route = useRoute();
const industry = await useContent(`/api/public/industries/${encodeURIComponent(String(route.params.slug))}`);
const { photo } = await usePagePhotos();
const crumbs = [['Industries', '/industries'], [industry.value.title, route.path]];
usePageSeo({
  title: industry.value.seo_title || `${industry.value.title} Construction | Pawil Ventures`,
  description: industry.value.seo_description || industry.value.excerpt,
  image: industry.value.image, crumbs,
});
</script>
