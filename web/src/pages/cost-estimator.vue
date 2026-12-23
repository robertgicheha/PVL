<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <AboutHero :title="page.title" :excerpt="page.excerpt" :image="heroImage" :image-alt="page.hero_image_alt || ''" :crumbs="crumbs" :button="{ label: page.cta_label || 'Start an estimate', to: page.cta_url || '#more' }" />

    <!-- ═══════════════ THREE CARDS (overlapping the hero) ═══════════════ -->
    <AboutCards :cards="cards" />

    <!-- ═══════════════ ESTIMATOR ═══════════════ -->
    <section id="more" class="st-light scroll-mt-20">
      <div class="mx-auto grid w-full max-w-6xl gap-10 px-6 py-14 md:py-16 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <h2 class="st-title">Estimate your building budget</h2>
          <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">A planning aid, not a quotation. Enter the floor area, the type of building and the finish you have in mind to see an indicative range.</p>
          <div v-if="!config?.available" class="mt-7 border border-border bg-card p-8 shadow-sm">
            <h3 class="text-xl font-semibold text-foreground">The estimator is being prepared</h3>
            <p class="mt-2 text-sm leading-relaxed text-muted-foreground">Our current rates are being confirmed. Send us your floor area and location and we will discuss your budget with you.</p>
            <div class="mt-6 flex flex-wrap gap-3">
              <router-link to="/get-a-quote" class="st-btn">Get a quote</router-link>
              <router-link to="/book-a-visit" class="st-btn-light border border-border">Book a consultation</router-link>
            </div>
          </div>
          <template v-else>
            <p v-if="!config.approved" role="note" class="mt-6 border border-amber-400 bg-amber-50 p-4 text-sm font-semibold text-amber-900">Preview only: these are sample rates awaiting confirmation. They are not Pawil Ventures prices.</p>
            <form class="mt-6 space-y-4 border border-border bg-card p-6 shadow-sm sm:p-8" @submit.prevent="calculate">
              <h3 class="text-xl font-semibold text-foreground">Your building</h3>
              <FormField v-model="input.area" label="Total floor area (m²)" type="number" min="20" max="5000" required />
              <FormField v-model="input.type" label="Building type" as="select" :options="config.types" required />
              <FormField v-model="input.finish" label="Finish level" as="select" :options="config.finishes" required />
              <button class="st-btn w-full" :disabled="calc.busy.value">Calculate range</button>
            </form>
            <div v-if="result" class="mt-6">
              <div class="st-navy p-7 text-white" role="status">
                <p class="text-sm text-blue-100">Indicative budget range</p>
                <p class="mt-2 text-2xl font-extrabold sm:text-3xl">{{ money(result.low) }} – {{ money(result.high) }}</p>
                <p class="mt-3 text-xs text-blue-100">Excludes land, professional and approval fees unless a quotation states otherwise. Site conditions and design can change the cost significantly.</p>
              </div>
              <FormSuccess v-if="reference" class="mt-6" :reference="reference" />
              <form v-else class="relative mt-6 space-y-4 border border-border bg-card p-6 shadow-sm sm:p-8" @submit.prevent="send">
                <h3 class="text-xl font-semibold text-foreground">Want us to review it with you?</h3>
                <ContactFields :model-value="form" :errors="lead.errors.value" />
                <HoneypotField v-model="form.website" />
                <TurnstileBox ref="box" v-model="turnstile" />
                <button class="st-btn w-full" :disabled="lead.busy.value">Send me advice</button>
              </form>
            </div>
          </template>
        </div>
        <aside class="space-y-6 self-start lg:sticky lg:top-24">
          <div class="st-navy p-7 text-white">
            <h2 class="text-lg font-semibold">What changes the cost</h2>
            <ul class="mt-4 space-y-3 text-sm text-blue-100">
              <li v-for="f in factors" :key="f" class="flex gap-2"><Icon name="check" class="mt-0.5 size-4 shrink-0 text-brand" />{{ f }}</li>
            </ul>
          </div>
          <div v-if="guides.length" class="border border-border bg-card p-6">
            <h2 class="text-base font-semibold text-foreground">Cost guides</h2>
            <ul class="mt-3 space-y-3 text-sm">
              <li v-for="p in guides" :key="p.slug"><router-link :to="`/blog/${p.slug}`" class="text-foreground hover:text-primary">{{ p.title }}</router-link></li>
            </ul>
          </div>
        </aside>
      </div>
    </section>

    <!-- ═══════════════ HOW WE PRICE ═══════════════ -->
    <section v-if="blocks.process?.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <h2 class="text-3xl font-semibold tracking-tight text-white">From estimate to a fixed quotation</h2>
        <ol class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          <li v-for="(s, i) in blocks.process" :key="s.title" class="st-card p-6">
            <span class="text-3xl font-light text-brand">{{ String(i + 1).padStart(2, '0') }}</span>
            <h3 class="mt-3 text-base font-semibold text-white">{{ s.title }}</h3>
            <p class="mt-2 text-xs leading-relaxed text-blue-100">{{ s.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ═══════════════ PAGE TEXT (Dashboard > Pages > Cost estimator) ═══════════════ -->
    <AboutText :page="page" heading="Planning a realistic construction budget" :image="photo(8).image" :image-alt="photo(8).alt" />

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <AboutCta title="Want an exact figure?" text="Share your drawings or plans and we will prepare a written quotation." />
  </div>
</template>

<script setup lang="ts">
// COST ESTIMATOR. About-page layout. Words: Dashboard > Pages > Cost estimator. Rates: Dashboard > Settings.
import { computed, ref, reactive, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useApi, useContent, usePage, money } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { useSubmit } from '../composables/useSubmit.js';
import { dataLayer } from '../composables/useVisitor.js';
import { usePagePhotos } from '../composables/usePagePhotos.js';

const route = useRoute();
const page = await usePage('cost-estimator', { title: 'Construction cost estimator' });
const options = await useApi('/api/estimator');
const blocks = await useContent('/api/public/blocks');
const posts = await useApi('/api/public/posts', { query: { category: 'Costs & Budgeting' } });
const { photo } = await usePagePhotos();
const config = computed(() => options.data.value);
const crumbs = [['Cost estimator', route.path]];
usePageSeo({
  title: page.value.seo_title || 'Construction Cost Estimator Kenya | Pawil Ventures', description: page.value.seo_description || page.value.excerpt,
  image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs,
});
const heroImage = computed(() => page.value.hero_image || photo(4).image);
const guides = computed<any[]>(() => (posts.data.value?.items || []).slice(0, 4));
const factors = ['Floor area and number of floors', 'Soil, slope and access to the site', 'Structure: foundations, slabs and roofing', 'Finishes, fittings and fixtures', 'Approvals, professional fees and utilities'];
const cards = computed(() => [
  { title: 'Get a written quotation', text: 'An estimate is a starting point. Send your plans and we will price the actual scope, item by item.', image: photo(0).image, icon: 'file', to: '/get-a-quote', label: 'Get a quote' },
  { title: 'Talk it through', text: 'Book a consultation to discuss your budget, the stages of the build and where you can save without cutting corners.', image: photo(1).image, icon: 'calendar', to: '/book-a-visit', label: 'Book a consultation' },
  { title: 'Read our cost guides', text: 'Articles on building costs, materials and budgeting in Kenya, written from the work we do on site.', image: photo(2).image, icon: 'calculator', to: '/blog?category=Costs%20%26%20Budgeting', label: 'Read the guides' },
]);

const input = reactive({ area: '', type: '', finish: '' });
const result = ref(null);
const form = reactive({ name: '', phone: '', email: '', consent: false, website: '' });
const turnstile = ref('');
const box = ref(null);
const reference = ref('');
const calc = useSubmit();
const lead = useSubmit();
watch(input, () => { result.value = null; });

async function calculate() {
  result.value = await calc.submit('/api/estimate', input);
}
async function send() {
  const response = await lead.submit('/api/estimate/enquiry', { ...form, ...input, ...visitInfo(), turnstile: turnstile.value });
  box.value?.reset();
  if (response) {
    reference.value = response.ref;
    dataLayer('generate_lead', { lead_type: 'estimate' });
  }
}
</script>
