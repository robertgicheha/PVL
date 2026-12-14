<template>
  <div class="st-page">
    <a href="/api/public/download-guard" class="sr-only" tabindex="-1" aria-hidden="true" rel="nofollow">Download this document as a PDF</a>
    <!-- ═══════════════ HERO ═══════════════ -->
    <AboutHero :title="page.title" :excerpt="page.excerpt" :image="heroImage" :image-alt="page.hero_image_alt || ''" :crumbs="crumbs" :button="{ label: page.cta_label || 'Read the profile', to: page.cta_url || '#profile-book-title' }" />

    <!-- ═══════════════ DOCUMENT CARDS (overlapping the hero) ═══════════════ -->
    <section class="st-navy relative z-10 pb-14">
      <ul class="mx-auto -mt-28 grid w-full max-w-6xl gap-5 px-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        <li v-for="d in items" :key="d.slug" class="st-card flex flex-col">
          <router-link :to="`/downloads/${d.slug}`" class="block aspect-[4/3] overflow-hidden bg-white">
            <img v-if="d.cover" :src="d.cover" :srcset="imageSet(d.cover)" sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" :alt="d.cover_alt || d.title" width="640" height="480" loading="lazy" class="size-full object-cover object-top transition-transform duration-500 hover:scale-105" />
            <span v-else class="grid size-full place-items-center text-4xl font-bold text-primary">PDF</span>
          </router-link>
          <div class="flex grow flex-col p-5">
            <p v-if="d.category" class="text-[11px] font-bold uppercase tracking-wider text-brand">{{ d.category }}</p>
            <h2 class="mt-1 text-lg font-semibold leading-snug text-white">{{ d.title }}</h2>
            <p class="mt-2 grow text-xs leading-relaxed text-blue-100 line-clamp-3">{{ d.excerpt }}</p>
            <div class="mt-5 flex flex-wrap gap-2">
              <router-link :to="`/downloads/${d.slug}`" class="inline-flex min-h-[2.75rem] items-center justify-center rounded-[var(--btn-radius,0.2rem)] bg-white px-8 text-[0.85rem] font-semibold text-gray-600 hover:bg-gray-100">Read online<span class="sr-only">: {{ d.title }}</span></router-link>
            </div>
            <ShareBar class="mt-5 border-t border-white/15 pt-4" :url="`${base}/downloads/${d.slug}`" :title="d.title" :text="d.excerpt" label="Share" dark compact />
          </div>
        </li>
      </ul>
      <p v-if="!items.length" class="mx-auto -mt-20 max-w-6xl px-6 text-blue-100">Documents will be available here soon.</p>
    </section>

    <!-- ═══════════════ PAGE TEXT (Dashboard > Pages > Downloads) ═══════════════ -->
    <AboutText :page="page" heading="About these documents" :image="photo(4).image" :image-alt="photo(4).alt" />
    <AboutCta title="Need a document that is not here?" text="Ask us for certificates, drawings or a detailed quotation." label="Contact us" to="/contact" message="Hello Pawil Ventures, I would like to request a document." />

      <!-- ═══════════════ COMPANY PROFILE READER ═══════════════ -->
    <div class="border-t border-white/10 bg-[var(--st-navy)]">
      <CompanyProfileBook heading="Read our company profile, page by page" />
    </div>

    <!-- ═══════════════ CONTACT FORM (same as the home page) ═══════════════ -->
    <section class="border-t border-border bg-white py-14 md:py-16">
      <div class="mx-auto grid w-full max-w-6xl items-start gap-10 px-6 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p class="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">Contact us</p>
          <h2 class="mt-2 text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-[1.75rem]">Need to talk to our team?</h2>
          <p class="mt-3 text-sm leading-relaxed text-muted-foreground">Tell us what you want to build, repair or protect. <a :href="`tel:${site.phone?.replace(/\s/g, '')}`" class="font-semibold text-primary">{{ site.phone }}</a></p>
        </div>
        <div class="rounded-md border border-border bg-white p-5 sm:p-7">
          <ContactForm />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// DOWNLOADS: documents uploaded in Dashboard > Content > Downloads. Same layout as the About page.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, imageSet } from '../../composables/useSite.js';
import { usePagePhotos } from '../../composables/usePagePhotos.js';
import { usePageSeo } from '../../composables/useSeo.js';
import ShareBar from '../../components/ShareBar.vue';
import CompanyProfileBook from '../../components/CompanyProfileBook.vue';
import ContactForm from '../../components/ContactForm.vue';
import { useRuntimeConfig } from '../../composables/nuxt-compat.js';

const base = useRuntimeConfig().public.siteUrl.replace(/\/$/, '');

const route = useRoute();
const page = await useContent('/api/public/pages/downloads');
const { data: site } = await useSite();
const { photo } = await usePagePhotos();
const crumbs = [[page.value.title, route.path]];
const list = await useContent('/api/public/downloads');
const items = computed<any[]>(() => list.value || []);
const heroImage = computed(() => page.value.hero_image || items.value.find((d) => d.cover)?.cover || photo(2).image);

usePageSeo({
  title: page.value.seo_title || 'Downloads: Company Profile and Documents | Pawil Ventures', description: page.value.seo_description || page.value.excerpt,
  image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs,
});
</script>
