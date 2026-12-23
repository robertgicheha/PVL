<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <AboutHero :title="page.title" :excerpt="page.excerpt" :image="heroImage" :image-alt="page.hero_image_alt || ''" :crumbs="crumbs" :button="{ label: page.cta_label || 'Read the answers', to: page.cta_url || '#more' }" />

    <!-- ═══════════════ THREE CARDS (overlapping the hero) ═══════════════ -->
    <AboutCards :cards="cards" />

    <!-- ═══════════════ QUESTIONS ═══════════════ -->
    <section id="more" class="st-light scroll-mt-20">
      <div class="mx-auto grid w-full max-w-6xl gap-10 px-6 py-14 md:py-16 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div>
          <h2 class="st-title">Questions and answers</h2>
          <form role="search" class="mt-6 flex border-2 border-[var(--st-navy)] bg-card" @submit.prevent>
            <label class="sr-only" for="faq-search">Search the questions</label>
            <input id="faq-search" v-model="q" type="search" placeholder="Search the questions…" class="min-w-0 grow bg-transparent px-4 py-3 text-sm text-foreground outline-none" />
            <span class="grid w-12 place-items-center text-foreground" aria-hidden="true"><Icon name="search" class="size-4" /></span>
          </form>
          <div class="mt-6 grid gap-3">
            <details v-for="(faq, i) in shown" :key="faq.question" class="group border border-border bg-card shadow-sm" :open="i === 0 && !q">
              <summary class="flex cursor-pointer list-none items-center justify-between gap-6 px-6 py-4 text-sm font-semibold text-foreground">
                {{ faq.question }}<Icon name="chevron" class="size-5 shrink-0 text-muted-foreground transition group-open:rotate-180" />
              </summary>
              <p class="px-6 pb-5 text-sm leading-relaxed text-muted-foreground">{{ faq.answer }}</p>
            </details>
            <p v-if="!shown.length" class="border border-border bg-card p-6 text-sm text-foreground" role="status">No question matches “{{ q }}”. Ask us directly and we will answer within one working day.</p>
          </div>
        </div>
        <aside class="space-y-6 self-start lg:sticky lg:top-24">
          <div class="st-navy p-7 text-white">
            <h2 class="text-lg font-semibold">Still have a question?</h2>
            <p class="mt-2 text-sm leading-relaxed text-blue-100">Call, WhatsApp or send a message. We reply within one working day.</p>
            <a :href="`tel:${site.phone?.replace(/\s/g, '')}`" class="st-btn mt-5 w-full">Call {{ site.phone }}</a>
            <router-link to="/contact" class="st-btn-light mt-3 w-full">Send a message</router-link>
          </div>
          <div class="border border-border bg-card p-6">
            <h2 class="text-base font-semibold text-foreground">Popular next steps</h2>
            <ul class="mt-3 space-y-2 text-sm">
              <li v-for="[label, to] in nextSteps" :key="to"><router-link :to="to" class="inline-flex items-center gap-2 text-foreground hover:text-primary"><Icon name="arrow" class="size-3.5 text-primary" />{{ label }}</router-link></li>
            </ul>
          </div>
        </aside>
      </div>
    </section>

    <!-- ═══════════════ HOW WE WORK ═══════════════ -->
    <section v-if="blocks.process?.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <h2 class="text-3xl font-semibold tracking-tight text-white">From first question to handover</h2>
        <ol class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          <li v-for="(s, i) in blocks.process" :key="s.title" class="st-card p-6">
            <span class="text-3xl font-light text-brand">{{ String(i + 1).padStart(2, '0') }}</span>
            <h3 class="mt-3 text-base font-semibold text-white">{{ s.title }}</h3>
            <p class="mt-2 text-xs leading-relaxed text-blue-100">{{ s.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ═══════════════ PAGE TEXT (Dashboard > Pages > FAQs) ═══════════════ -->
    <AboutText :page="page" heading="Before you start a project" :image="photo(5).image" :image-alt="photo(5).alt" />

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <AboutCta />
  </div>
</template>

<script setup lang="ts">
// FAQ PAGE. About-page layout. Questions: Dashboard > FAQs. Words around them: Dashboard > Pages > FAQs.
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, usePage, useSite } from '../composables/useSite.js';
import { usePageSeo, faqSchema } from '../composables/useSeo.js';
import { usePagePhotos } from '../composables/usePagePhotos.js';

const { data: site } = await useSite();
const route = useRoute();
const page = await usePage('faq', { title: 'Frequently asked questions' });
const faqs = await useContent('/api/public/faqs');
const blocks = await useContent('/api/public/blocks');
const { photo } = await usePagePhotos();
const crumbs = [['FAQs', route.path]];
usePageSeo({
  title: page.value.seo_title || 'Construction FAQs | Pawil Ventures', description: page.value.seo_description || page.value.excerpt,
  image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs,
  schema: faqs.value.length ? [faqSchema(faqs.value)] : [],
});

const heroImage = computed(() => page.value.hero_image || photo(3).image);
const q = ref('');
const shown = computed(() => {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
  return (faqs.value as any[]).filter((f) => words.every((w) => `${f.question} ${f.answer}`.toLowerCase().includes(w)));
});
const nextSteps = [['Get a quote', '/get-a-quote'], ['Book a site visit', '/book-a-visit'], ['Estimate your building cost', '/cost-estimator'], ['Read our guides', '/blog'], ['Read our company profile', '/downloads']];
const cards = computed(() => [
  { title: 'Get a quotation', text: 'Send your drawings, photos or a short description. We reply with the next steps and, where we can, a written quotation.', image: photo(0).image, icon: 'file', to: '/get-a-quote', label: 'Get a quote' },
  { title: 'Book a site visit', text: 'Choose a day and time for our team to see your plot or premises, or meet us for a consultation.', image: photo(1).image, icon: 'calendar', to: '/book-a-visit', label: 'Book a visit' },
  { title: 'Estimate your budget', text: 'Use the cost estimator for an indicative range by floor area, building type and finish level before you talk to us.', image: photo(2).image, icon: 'calculator', to: '/cost-estimator', label: 'Open the estimator' },
]);
</script>
