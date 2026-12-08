<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <section class="st-hero relative isolate overflow-hidden">
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
      <div class="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-12 sm:px-6 md:grid-cols-[1fr_17rem] lg:py-16">
        <div>
          <nav aria-label="Breadcrumb" class="mb-5 text-xs text-blue-100">
            <router-link to="/" class="hover:underline">Home</router-link> / <router-link to="/downloads" class="hover:underline">Downloads</router-link> / <span aria-current="page" class="font-semibold text-white">{{ item.title }}</span>
          </nav>
          <p v-if="item.category" class="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">{{ item.category }}</p>
          <h1 class="max-w-2xl text-[2rem] font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl">{{ item.title }}</h1>
          <p class="mt-4 max-w-xl text-[0.95rem] leading-relaxed text-blue-50 sm:text-lg">{{ item.excerpt }}</p>
          <div class="mt-7 flex flex-wrap gap-3">
            <a :href="item.file" download class="st-btn" @click="count"><Icon name="download" class="mr-2 size-4" />Download PDF</a>
            <a href="#read" class="st-btn-light">Read online</a>
          </div>
          <ShareBar class="mt-8" :url="url" :title="item.title" :text="item.excerpt" label="Share" dark compact />
        </div>
        <img v-if="item.cover" :src="item.cover" :srcset="imageSet(item.cover)" sizes="272px" :alt="item.cover_alt || item.title" width="640" height="905" fetchpriority="high" class="mx-auto w-48 bg-white shadow-2xl ring-1 ring-white/20 max-md:hidden md:w-full" />
      </div>
    </section>

    <!-- ═══════════════ READER ═══════════════ -->
    <section id="read" class="st-light scroll-mt-16">
      <div class="mx-auto w-full max-w-6xl px-5 py-10 sm:px-6 md:py-14">
        <div v-if="item.body" class="prose-pv mb-8 max-w-3xl text-sm" v-html="item.body"></div>
        <PdfReader :url="item.file" :title="item.title" @download="count" />
      </div>
    </section>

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
    <section class="st-navy border-t border-white/10">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-6">
        <div>
          <h2 class="text-2xl font-semibold text-white">Ready to talk about your project?</h2>
          <p class="mt-2 text-sm text-blue-100">Tell us what you want to build, repair or protect.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <router-link to="/get-a-quote" class="st-btn">Get a Quote</router-link>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I have read your company profile and would like to talk.')" target="_blank" rel="noopener" class="st-btn-light">WhatsApp us</a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// ONE DOWNLOAD: read the PDF on the page, download it or share it.
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';
import { useRuntimeConfig } from '../../composables/nuxt-compat.js';
import PdfReader from '../../components/PdfReader.vue';
import ShareBar from '../../components/ShareBar.vue';

const route = useRoute();
const item = await useContent(`/api/public/downloads/${encodeURIComponent(route.params.slug as string)}`);
const { data: site } = await useSite();
const base = useRuntimeConfig().public.siteUrl.replace(/\/$/, '');
const url = `${base}/downloads/${item.value.slug}`;
let counted = false;
function count() {
  if (counted) return;
  counted = true;
  fetch(`/api/public/downloads/${encodeURIComponent(item.value.slug)}/count`, { method: 'POST', keepalive: true }).catch(() => {});
}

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
