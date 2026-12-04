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
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">Get a quote</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">Three short steps. Attach drawings or photos if you have them.</p>
      </div>
    </section>
    <!-- ═══════════════ QUOTE FORM ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-3xl">
        <FormSuccess v-if="reference" :reference="reference"><RouterLink to="/projects" class="link mt-4">Browse our projects meanwhile</RouterLink></FormSuccess>
        <form v-else class="rounded-2xl bg-card border border-border shadow-sm relative space-y-5 p-6 sm:p-8" @submit.prevent="send">
          <ol class="flex gap-2" aria-label="Progress">
            <li v-for="(name, i) in steps" :key="name" class="flex-1" :aria-current="i === step ? 'step' : undefined">
              <span class="block h-1.5 rounded-full" :class="i <= step ? 'bg-brand-700' : 'bg-line'" />
              <span class="mt-1.5 block text-xs font-semibold" :class="i === step ? 'text-ink' : 'text-ink-soft'">{{ name }}</span>
            </li>
          </ol>
          <h2 ref="heading" tabindex="-1" class="text-xl outline-none">Step {{ step + 1 }} of 3: {{ steps[step] }}</h2>

          <!-- v-if keeps only the visible step in the form, so the browser validates one step at a time. -->
          <div v-if="step === 0" class="space-y-4">
            <FormField v-model="form.service" label="Which service?" as="select" :options="services" required />
            <FormField v-model="form.projectType" label="Property type" as="select" :options="['Residential', 'Commercial', 'Industrial', 'Institutional', 'Land']" required />
            <CountyTown v-model:county="form.county" v-model:town="form.town" v-model:town-other="form.townOther" :errors="errors" />
            <FormField v-model="form.location" label="Plot, estate or landmark" placeholder="For example: near Janla Building, off Namanga Road" optional />
          </div>
          <div v-else-if="step === 1" class="space-y-4">
            <FormField v-model="form.message" label="Describe the work" as="textarea" required placeholder="Size, what you want done, any problems such as leaks" />
            <FormField v-model="form.budget" label="Budget range" as="select" optional :options="['Under KES 500,000', 'KES 500,000 – 2 million', 'KES 2 – 5 million', 'KES 5 – 15 million', 'Over KES 15 million', 'Not sure']" />
            <FormField v-model="form.timeline" label="When do you want to start?" as="select" optional :options="['As soon as possible', 'Within 3 months', '3 – 6 months', 'Later', 'Just planning']" />
            <FormField v-model="form.plotStatus" label="Do you have drawings?" as="select" optional :options="['Yes, approved', 'Yes, not yet approved', 'No']" />
            <div>
              <label for="quote-file" class="label">Drawing or photo <span class="font-normal text-ink-soft">(optional; PDF, JPG or PNG, up to 8 MB)</span></label>
              <input id="quote-file" type="file" accept=".pdf,.jpg,.jpeg,.png" class="input" @change="pickFile">
              <p v-if="file" class="mt-1 text-sm">Attached: {{ file.name }}</p>
              <p v-if="errors.file" class="error-text">{{ errors.file }}</p>
            </div>
          </div>
          <div v-else class="space-y-4">
            <ContactFields v-model="form" :errors="errors" />
            <TurnstileBox ref="box" v-model="turnstile" />
          </div>

          <HoneypotField v-model="form.website" />
          <div class="flex justify-between gap-3">
            <button v-if="step > 0" type="button" class="btn-line" @click="go(step - 1)">Back</button><span v-else />
            <button class="btn-brand" :disabled="busy">{{ step < 2 ? 'Continue' : busy ? 'Sending…' : 'Send my request' }}</button>
          </div>
        </form>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// QUOTE REQUEST: three steps.
import { computed, ref, reactive, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { useSite, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { useSubmit } from '../composables/useSubmit.js';
import { visitInfo, dataLayer } from '../composables/useVisitor.js';

const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const services = computed(() => [...site.value.services.map((s) => s.title), 'Not sure yet']);
const crumbs = [['Get a quote', '/get-a-quote']];
usePageSeo({ title: 'Get a Construction Quote | Pawil Ventures', description: 'Request a quote for building, renovation, interiors, civil works or waterproofing. Attach drawings or photos.', crumbs });

const steps = ['Project', 'Details', 'Your contacts'];
const step = ref(0);
const form = reactive({ service: '', projectType: '', county: '', town: '', townOther: false, location: '', message: '', budget: '', timeline: '', plotStatus: '', name: '', phone: '', email: '', consent: false, website: '' });
const file = ref<File | null>(null);
const turnstile = ref('');
const box = ref(null);
const reference = ref('');
const heading = ref(null);
const { busy, message, errors, submit } = useSubmit();

async function go(next: number) {
  step.value = next;
  await nextTick();
  heading.value?.focus();
}
function pickFile(event: any) {
  const chosen = event.target.files[0] || null;
  errors.value = { ...errors.value, file: chosen && chosen.size > 8 * 1024 * 1024 ? 'The file must be 8 MB or smaller' : '' };
  file.value = errors.value.file ? null : chosen;
}
async function send() {
  if (step.value < 2) return go(step.value + 1);
  const body = new FormData();
  const info = visitInfo();
  for (const [key, value] of Object.entries({ ...form, ...info, utm: JSON.stringify(info.utm || {}), type: 'quote', turnstile: turnstile.value })) {
    body.append(key, value ?? '');
  }
  if (file.value) body.append('file', file.value);
  const result = await submit('/api/leads', body);
  box.value?.reset();
  if (result) {
    reference.value = result.ref;
    dataLayer('generate_lead', { lead_type: 'quote' });
  }
}
</script>
