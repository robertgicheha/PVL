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
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">Construction cost estimator</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">A planning aid, not a quotation.</p>
      </div>
    </section>
    <!-- ═══════════════ ESTIMATOR ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-3xl">
        <div v-if="!config?.available" class="rounded-2xl bg-card border border-border shadow-sm p-8 text-center">
          <h2 class="text-xl">The estimator is being prepared</h2>
          <p class="lead">Send us your floor area and location and we will discuss your budget.</p>
          <RouterLink to="/get-a-quote" class="btn-brand mt-6">Get a quote</RouterLink>
        </div>
        <template v-else>
          <p v-if="!config.approved" role="note" class="mb-5 rounded-2xl border border-amber-400 bg-amber-50 p-4 text-sm font-semibold text-amber-900">Preview only: these are sample rates awaiting confirmation. They are not Pawil Ventures prices.</p>
          <form class="rounded-2xl bg-card border border-border shadow-sm space-y-4 p-6 sm:p-8" @submit.prevent="calculate">
            <h2 class="text-xl">Your building</h2>
            <FormField v-model="input.area" label="Total floor area (m²)" type="number" min="20" max="5000" required />
            <FormField v-model="input.type" label="Building type" as="select" :options="config.types" required />
            <FormField v-model="input.finish" label="Finish level" as="select" :options="config.finishes" required />
            <button class="btn-brand w-full" :disabled="calc.busy.value">Calculate range</button>
          </form>
          <div v-if="result" class="mt-6">
            <div class="rounded-3xl bg-ink p-7 text-white" role="status">
              <p class="text-sm text-slate-300">Indicative budget range</p>
              <p class="mt-2 text-2xl font-extrabold sm:text-3xl">{{ money(result.low) }} – {{ money(result.high) }}</p>
              <p class="mt-3 text-xs text-slate-300">Excludes land, professional and approval fees unless a quotation states otherwise. Site conditions and design can change the cost significantly.</p>
            </div>
            <FormSuccess v-if="reference" class="mt-6" :reference="reference" />
            <form v-else class="rounded-2xl bg-card border border-border shadow-sm relative mt-6 space-y-4 p-6 sm:p-8" @submit.prevent="send">
              <h2 class="text-xl">Want us to review it with you?</h2>
              <ContactFields v-model="form" :errors="lead.errors.value" />
              <HoneypotField v-model="form.website" />
              <TurnstileBox ref="box" v-model="turnstile" />
              <button class="btn-brand w-full" :disabled="lead.busy.value">Send me advice</button>
            </form>
          </div>
        </template>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// COST ESTIMATOR.
import { computed, ref, reactive, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useApi, useSite, imageSet, money } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { useSubmit } from '../composables/useSubmit.js';
import { dataLayer } from '../composables/useVisitor.js';

const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const options = await useApi('/api/estimator');
const config = computed(() => options.data.value);
const crumbs = [['Cost estimator', '/cost-estimator']];
usePageSeo({ title: 'Construction Cost Estimator Kenya | Pawil Ventures', description: 'Get an indicative construction budget range by floor area, building type and finish level.', crumbs });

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
