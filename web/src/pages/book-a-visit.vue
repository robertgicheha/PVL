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
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">Book a site visit or consultation</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">Times are East Africa Time. We confirm every booking before the visit.</p>
      </div>
    </section>
    <!-- ═══════════════ BOOKING FORM ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-3xl">
        <FormSuccess v-if="booked" :reference="booked.ref" title="Your request is in.">
          <p v-if="booked.when" class="mt-2 text-sm text-green-900">Requested time: {{ booked.when }}. We will confirm it with you.</p>
        </FormSuccess>
        <form v-else class="rounded-2xl bg-card border border-border shadow-sm relative space-y-5 p-6 sm:p-8" @submit.prevent="send">
          <fieldset>
            <legend class="label">What would you like?</legend>
            <div class="grid grid-cols-2 gap-2">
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
          <ContactFields v-model="form" :errors="errors" />
          <FormField v-model="form.message" label="Anything we should know?" as="textarea" optional />
          <HoneypotField v-model="form.website" />
          <TurnstileBox ref="box" v-model="turnstile" />
          <button class="btn-brand w-full" :disabled="busy">{{ busy ? 'Sending…' : 'Request this time' }}</button>
        </form>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { toast } from '../composables/useToast.js';
// SITE VISIT BOOKING.
import { computed, ref, reactive, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useSite, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { useSubmit } from '../composables/useSubmit.js';
import { dataLayer } from '../composables/useVisitor.js';
import { $fetch } from '../composables/nuxt-compat.js';

const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const crumbs = [['Book a visit', '/book-a-visit']];
usePageSeo({ title: 'Book a Site Visit or Consultation | Pawil Ventures', description: 'Choose a day and time for a site visit or consultation with Pawil Ventures.', crumbs });

const form = reactive({ kind: 'site_visit', slot: '', county: '', town: '', townOther: false, location: '', message: '', name: '', phone: '', email: '', consent: false, website: '' });
const date = ref('');
const slots = ref(null);
const minDate = ref('');
const maxDate = ref('');
const turnstile = ref('');
const box = ref(null);
const booked = ref(null);
const { busy, message, errors, submit } = useSubmit();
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
