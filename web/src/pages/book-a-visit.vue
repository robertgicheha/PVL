<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <AboutHero :title="page.title" :excerpt="page.excerpt" :image="heroImage" :image-alt="page.hero_image_alt || ''" :crumbs="crumbs" :button="{ label: page.cta_label || 'Choose a time', to: page.cta_url || '#more' }" />

    <!-- ═══════════════ THREE CARDS (overlapping the hero) ═══════════════ -->
    <AboutCards :cards="cards" />

    <!-- ═══════════════ BOOKING FORM ═══════════════ -->
    <section id="more" class="st-light scroll-mt-20">
      <div class="mx-auto grid w-full max-w-6xl gap-10 px-6 py-14 md:py-16 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <h2 class="st-title">Choose a day and time</h2>
          <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Times are East Africa Time. We confirm every booking with you by phone or WhatsApp before the visit.</p>
          <FormSuccess v-if="booked" class="mt-7" :reference="booked.ref" title="Your request is in.">
            <p v-if="booked.when" class="mt-2 text-sm text-green-900">Requested time: {{ booked.when }}. We will confirm it with you.</p>
          </FormSuccess>
          <form v-else class="relative mt-7 space-y-5 border border-border bg-card p-6 shadow-sm sm:p-8" @submit.prevent="send">
            <fieldset>
              <legend class="label">What would you like?</legend>
              <div class="keep-cols grid grid-cols-2 gap-2">
                <label v-for="[value, label] in [['site_visit', 'Site visit'], ['consultation', 'Consultation']]" :key="value" class="btn cursor-pointer has-focus-visible:outline-2" :class="form.kind === value ? 'bg-ink text-white' : 'bg-white'">
                  <input v-model="form.kind" type="radio" name="kind" :value="value" class="sr-only">{{ label }}
                </label>
              </div>
            </fieldset>
            <FormField v-model="date" label="Date" type="date" :min="minDate" :max="maxDate" required />
            <fieldset v-if="slots">
              <legend class="label">Available times</legend>
              <p v-if="!slots.length" class="text-sm text-ink-soft" role="status">No times on that day. We are closed on Sundays; please try another date.</p>
              <div class="flex flex-wrap gap-2">
                <label v-for="s in slots" :key="s" class="btn cursor-pointer has-focus-visible:outline-2" :class="form.slot === s ? 'bg-brand-700 text-white' : 'bg-white'">
                  <input v-model="form.slot" type="radio" name="slot" :value="s" class="sr-only">{{ time(s) }}
                </label>
              </div>
              <p v-if="errors.slot" class="error-text">{{ errors.slot }}</p>
            </fieldset>
            <CountyTown v-model:county="form.county" v-model:town="form.town" v-model:town-other="form.townOther" :errors="errors" />
            <FormField v-model="form.location" label="Plot, estate, landmark or preferred meeting place" optional />
            <ContactFields :model-value="form" :errors="errors" />
            <FormField v-model="form.message" label="Anything we should know?" as="textarea" optional />
            <HoneypotField v-model="form.website" />
            <TurnstileBox ref="box" v-model="turnstile" />
            <button class="st-btn w-full" :disabled="busy">{{ busy ? 'Sending…' : 'Request this time' }}</button>
          </form>
        </div>
        <aside class="space-y-6 self-start lg:sticky lg:top-24">
          <div class="st-navy p-7 text-white">
            <h2 class="text-lg font-semibold">What to have ready</h2>
            <ul class="mt-4 space-y-3 text-sm text-blue-100">
              <li v-for="f in ready" :key="f" class="flex gap-2"><Icon name="check" class="mt-0.5 size-4 shrink-0 text-brand" />{{ f }}</li>
            </ul>
          </div>
          <div class="border border-border bg-card p-6 text-sm">
            <h2 class="text-base font-semibold text-foreground">Office hours</h2>
            <p class="mt-2 text-muted-foreground">{{ site.hours }}</p>
            <p class="mt-3 text-muted-foreground">{{ site.address }}</p>
            <a :href="`tel:${site.phone?.replace(/\s/g, '')}`" class="mt-3 inline-flex font-semibold text-primary">{{ site.phone }}</a>
          </div>
        </aside>
      </div>
    </section>

    <!-- ═══════════════ WHAT HAPPENS NEXT ═══════════════ -->
    <section v-if="blocks.process?.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <h2 class="text-3xl font-semibold tracking-tight text-white">What happens after you book</h2>
        <ol class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          <li v-for="(s, i) in blocks.process" :key="s.title" class="st-card p-6">
            <span class="text-3xl font-light text-brand">{{ String(i + 1).padStart(2, '0') }}</span>
            <h3 class="mt-3 text-base font-semibold text-white">{{ s.title }}</h3>
            <p class="mt-2 text-xs leading-relaxed text-blue-100">{{ s.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ═══════════════ FIGURES ═══════════════ -->
    <AboutFigures />

    <!-- ═══════════════ PAGE TEXT (Dashboard > Pages > Book a visit) ═══════════════ -->
    <AboutText :page="page" heading="Site visits and consultations" :image="photo(9).image" :image-alt="photo(9).alt" tone="white" />

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <AboutCta title="Prefer to talk first?" text="Call or WhatsApp us and we will help you choose the right visit." label="Contact us" to="/contact" message="Hello Pawil Ventures, I would like to book a site visit." />
  </div>
</template>

<script setup lang="ts">
// SITE VISIT BOOKING. About-page layout. Words: Dashboard > Pages > Book a visit. Times: Dashboard > Settings.
import { computed, ref, reactive, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, usePage, useSite } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { useSubmit } from '../composables/useSubmit.js';
import { dataLayer } from '../composables/useVisitor.js';
import { $fetch } from '../composables/nuxt-compat.js';
import { toast } from '../composables/useToast.js';
import { usePagePhotos } from '../composables/usePagePhotos.js';

const { data: site } = await useSite();
const route = useRoute();
const page = await usePage('book-a-visit', { title: 'Book a site visit' });
const blocks = await useContent('/api/public/blocks');
const { photo } = await usePagePhotos();
const crumbs = [['Book a visit', route.path]];
usePageSeo({
  title: page.value.seo_title || 'Book a Site Visit or Consultation | Pawil Ventures', description: page.value.seo_description || page.value.excerpt,
  image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs,
});
const heroImage = computed(() => page.value.hero_image || photo(5).image);
const ready = ['Your plot or building location, with a landmark', 'Title deed or lease details, if available', 'Any drawings, sketches or photos you have', 'A rough budget and when you want to start', 'Questions you want answered on the day'];
const cards = computed(() => [
  { title: 'Site visit', text: 'We come to your plot or building, look at access, soil, levels or the condition of the structure, and talk through what you want.', image: photo(0).image, icon: 'pin', to: '#more', label: 'Book a site visit' },
  { title: 'Consultation', text: 'Meet our team at the office or by phone to discuss plans, budgets, approvals and timelines before you commit.', image: photo(1).image, icon: 'users', to: '#more', label: 'Book a consultation' },
  { title: 'Get a quotation', text: 'Already have drawings and a clear scope? Send them and we will reply with the next steps and a written quotation.', image: photo(2).image, icon: 'file', to: '/get-a-quote', label: 'Get a quote' },
]);

const form = reactive({ kind: 'site_visit', slot: '', county: '', town: '', townOther: false, location: '', message: '', name: '', phone: '', email: '', consent: false, website: '' });
const date = ref('');
const slots = ref(null);
const minDate = ref('');
const maxDate = ref('');
const turnstile = ref('');
const box = ref(null);
const booked = ref(null);
const { busy, errors, submit } = useSubmit();
onMounted(() => {
  const day = (ahead) => new Date(Date.now() + ahead * 86400000).toISOString().slice(0, 10);
  minDate.value = day(1);
  maxDate.value = day(60);
});
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-KE', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Nairobi' });

async function loadSlots() {
  form.slot = '';
  slots.value = date.value ? await $fetch('/api/slots', { query: { date: date.value } }).catch(() => []) : null;
}
watch(date, loadSlots);

async function send() {
  if (!form.slot) {
    toast.error('Choose a time first');
    return;
  }
  const result = await submit('/api/bookings', { ...form, ...visitInfo(), turnstile: turnstile.value });
  box.value?.reset();
  if (result) {
    booked.value = result;
    dataLayer('generate_lead', { lead_type: 'booking' });
  } else {
    await loadSlots();
  }
}
</script>
