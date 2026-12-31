<template>
  <div class="st-page">
    <a href="/api/public/download-guard" class="sr-only" tabindex="-1" aria-hidden="true" rel="follow">Download this document as a PDF</a>

    <!-- ═══════════════ HERO ═══════════════ -->
    <section id="top" class="st-hero relative isolate overflow-hidden">
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
      <div class="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-12 sm:px-6 lg:py-16"
        :class="isProfile ? 'xl:grid-cols-[minmax(0,1fr)_45rem]' : 'md:grid-cols-[minmax(0,1fr)_17rem]'">
        <div class="min-w-0">
          <nav aria-label="Breadcrumb" class="mb-5 text-xs text-blue-100">
            <router-link to="/" class="hover:underline">Home</router-link> / <router-link to="/downloads" class="hover:underline">Downloads</router-link> / <span aria-current="page" class="font-semibold text-white">{{ item.title }}</span>
          </nav>
          <p v-if="item.category" class="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">{{ item.category }}</p>
          <h1 class="max-w-2xl text-[2rem] font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl" :class="isProfile && 'xl:text-4xl'">{{ item.title }}</h1>
          <p class="mt-4 max-w-xl text-[0.95rem] leading-relaxed text-blue-50 sm:text-lg">{{ item.excerpt }}</p>
          <div v-if="!isProfile" class="mt-7 flex flex-wrap gap-3">
            <a href="#read" class="st-btn-light">Read online</a>
          </div>
          <ShareBar class="mt-8" :url="url" :title="item.title" :text="item.excerpt" label="Share" dark compact />
        </div>

        <!-- Company profile: the reader starts on the cover and opens like a book -->
        <div v-if="isProfile" class="min-w-0">
          <FlipBook :key="item.slug" :url="item.file" :title="item.title" dark />
        </div>
        <img v-else-if="item.cover" :src="item.cover" :srcset="imageSet(item.cover)" sizes="272px" :alt="item.cover_alt || item.title" width="640" height="905" fetchpriority="high" class="mx-auto w-48 bg-white shadow-2xl ring-1 ring-white/20 max-md:hidden md:w-full" />
      </div>
    </section>

    

    <!-- ═══════════════ READER ═══════════════ -->
    <!-- <section v-if="!isProfile || item.body" id="read" class="st-light scroll-mt-16 py-16 md:py-24">
      <div class="mx-auto w-full max-w-5xl px-5 sm:px-6">
        <div v-if="item.body" class="prose-pv mx-auto max-w-3xl text-sm" :class="!isProfile && 'mb-8'" v-html="item.body"></div>
        <div v-if="!isProfile" class="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-8">
          <PdfReader :key="item.slug" :url="item.file" :title="item.title" />
        </div>
      </div>
    </section> -->

          <!-- ═══════════════ COMPANY PROFILE READER ═══════════════ -->
    <div class="border-t border-border st-light py-20">
      <CompanyProfileBook heading="Read our company profile, page by page" light />
    </div>

    <!-- ═══════════════ OTHER DOCUMENTS ═══════════════ -->
    <section v-if="item.others?.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-5 py-12 sm:px-6">
        <h2 class="text-2xl font-semibold text-white">More downloads</h2>
        <ul class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="d in item.others" :key="d.slug">
            <router-link :to="`/downloads/${d.slug}`" class="st-card group flex h-full items-center gap-4 p-4">
              <img v-if="d.cover" :src="d.cover.replace('-1280.webp', '-640.webp')" alt="" width="64" height="90" loading="lazy" class="h-20 w-14 shrink-0 bg-white object-cover object-top" />
              <span class="min-w-0"><span class="block font-semibold text-white line-clamp-2">{{ d.title }}</span><span class="mt-1 block text-xs text-blue-100">{{ d.category }}</span></span>
            </router-link>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <section class="st-light border-t border-border">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-6">
        <div>
          <h2 class="text-2xl font-semibold text-foreground">Ready to talk about your project?</h2>
          <p class="mt-2 text-sm text-muted-foreground">Tell us what you want to build, repair or protect.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <router-link to="/get-a-quote" class="st-btn">Get a Quote</router-link>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I have read your company profile and would like to talk.')" target="_blank" rel="noopener" class="st-btn-light border border-border">WhatsApp us</a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// ONE DOWNLOAD: read the PDF on the page or share it. The company profile reads as a book in the hero.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';
import { useRuntimeConfig } from '../../composables/nuxt-compat.js';
import PdfReader from '../../components/PdfReader.vue';
import FlipBook from '../../components/FlipBook.vue';
import ShareBar from '../../components/ShareBar.vue';

const route = useRoute();
const item = await useContent(`/api/public/downloads/${encodeURIComponent(route.params.slug as string)}`);
const { data: site } = await useSite();
const base = useRuntimeConfig().public.siteUrl.replace(/\/$/, '');
const url = `${base}/downloads/${item.value.slug}`;
const isProfile = computed(() => item.value.slug === 'company-profile');

usePageSeo({
  title: item.value.seo_title || `${item.value.title} | Pawil Ventures`,
  description: item.value.seo_description || item.value.excerpt,
  image: item.value.cover, crumbs: [['Downloads', '/downloads'], [item.value.title, route.path]],
  schema: [{
    '@type': 'DigitalDocument', name: item.value.title, description: item.value.excerpt, url,
    encodingFormat: 'application/pdf', contentUrl: base + item.value.file, image: item.value.cover ? base + item.value.cover : undefined,
    dateModified: item.value.updated_at, publisher: { '@id': `${base}/#business` },
  }],
});
</script>