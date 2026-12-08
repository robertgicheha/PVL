<template>
  <div class="st-page">
    <!-- ═══════════════ HERO (same layout as the About page; photo from Dashboard > Page banners) ═══════════════ -->
    <section class="st-hero relative isolate overflow-hidden">
      <img :src="heroImage" :srcset="imageSet(heroImage)" sizes="100vw" :alt="banner?.alt || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover" />
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
      <div class="mx-auto flex min-h-[28rem] w-full max-w-6xl flex-col justify-center px-6 pb-40 pt-14 lg:min-h-[34rem]">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-blue-100">
          <router-link to="/" class="hover:underline">Home</router-link> / <span aria-current="page" class="font-semibold text-white">Get a quote</span>
        </nav>
        <p v-if="banner?.eyebrow" class="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">{{ banner.eyebrow }}</p>
        <h1 class="max-w-2xl text-4xl font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">Get a quote</h1>
        <p class="mt-5 max-w-lg text-base leading-relaxed text-blue-50 sm:text-lg">Tell us what you want to build, renovate or waterproof. Three short steps; attach drawings or photos if you have them.</p>
        <div class="mt-8 flex flex-wrap gap-3">
          <a href="#quote" class="st-btn">Start my quote</a>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like a quote.')" target="_blank" rel="noopener" class="st-btn-light min-h-[2.75rem] self-auto px-6">WhatsApp us instead</a>
        </div>
      </div>
    </section>

    <!-- ═══════════════ HOW IT WORKS (three cards overlapping the hero) ═══════════════ -->
    <section class="st-navy relative z-10 pb-14">
      <ol class="mx-auto -mt-28 grid w-full max-w-6xl gap-6 px-6 md:grid-cols-3">
        <li v-for="(card, i) in howItWorks" :key="card.title" class="st-card flex flex-col p-6">
          <div class="flex items-start justify-between gap-4">
            <span class="text-4xl font-semibold tabular-nums text-brand">0{{ i + 1 }}</span>
            <Icon :name="card.icon" class="size-9 shrink-0 text-white" />
          </div>
          <h2 class="mt-4 text-lg font-semibold leading-snug text-white">{{ card.title }}</h2>
          <p class="mt-2 text-xs leading-relaxed text-blue-100">{{ card.text }}</p>
        </li>
      </ol>
    </section>

    <!-- ═══════════════ QUOTE FORM AND CONTACTS ═══════════════ -->
    <section id="quote" class="st-light scroll-mt-20">
      <div class="mx-auto grid w-full max-w-6xl gap-12 px-6 py-14 md:py-16 lg:grid-cols-[1fr_20rem]">
       <div class="min-w-0">
        <h2 class="st-title mb-6">Your project</h2>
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
            <ContactFields :model-value="form" :errors="errors" />
            <TurnstileBox ref="box" v-model="turnstile" />
          </div>

          <HoneypotField v-model="form.website" />
          <div class="flex justify-between gap-3">
            <button v-if="step > 0" type="button" class="btn-line" @click="go(step - 1)">Back</button><span v-else />
            <button class="btn-brand" :disabled="busy">{{ step < 2 ? 'Continue' : busy ? 'Sending…' : 'Send my request' }}</button>
          </div>
        </form>
       </div>
        <aside class="self-start lg:sticky lg:top-24 lg:border-l lg:border-border lg:pl-10">
          <h2 class="st-title">Prefer to talk?</h2>
          <dl class="mt-5 space-y-4 text-sm">
            <div v-if="site.phone" class="relative pl-8"><dt class="text-xs text-muted-foreground"><Icon name="phone" class="absolute left-0 top-0.5 size-5 text-primary" />Call us</dt><dd><a class="font-semibold text-foreground hover:text-primary" :href="`tel:${site.phone.replace(/\s/g, '')}`">{{ site.phone }}</a></dd></div>
            <div v-if="site.email" class="relative pl-8"><dt class="text-xs text-muted-foreground"><Icon name="globe" class="absolute left-0 top-0.5 size-5 text-primary" />Email</dt><dd><a class="break-all font-semibold text-foreground hover:text-primary" :href="`mailto:${site.email}`">{{ site.email }}</a></dd></div>
            <div v-if="site.address" class="relative pl-8"><dt class="text-xs text-muted-foreground"><Icon name="pin" class="absolute left-0 top-0.5 size-5 text-primary" />Office</dt><dd class="font-semibold text-foreground">{{ site.address }}</dd></div>
            <div v-if="site.hours" class="relative pl-8"><dt class="text-xs text-muted-foreground"><Icon name="calendar" class="absolute left-0 top-0.5 size-5 text-primary" />Office hours</dt><dd class="font-semibold text-foreground">{{ site.hours }}</dd></div>
          </dl>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like a quote.')" target="_blank" rel="noopener" class="st-btn mt-6 w-full">WhatsApp us</a>
          <ul class="mt-8 space-y-2 border-t border-border pt-6 text-xs text-muted-foreground">
            <li v-for="point in promises" :key="point" class="flex gap-2"><Icon name="check" class="size-4 shrink-0 text-primary" />{{ point }}</li>
          </ul>
        </aside>
      </div>
    </section>

    <!-- ═══════════════ RECENT PROJECTS ═══════════════ -->
    <section v-if="recent.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <div class="flex flex-wrap items-center gap-x-10 gap-y-3">
          <h2 class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Recent projects</h2>
          <router-link to="/projects" class="inline-flex items-center gap-2 text-xs font-bold text-white hover:underline">View all projects <Icon name="arrow" class="size-4" /></router-link>
        </div>
        <ul class="mt-9 grid gap-6 md:grid-cols-3">
          <li v-for="p in recent" :key="p.slug">
            <router-link :to="`/${p.slug}`" class="st-card group flex h-full flex-col">
              <div class="aspect-[16/10] overflow-hidden"><img :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 768px) 360px, 100vw" :alt="p.image_alt || p.title" width="640" height="400" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
              <div class="flex grow items-end justify-between gap-4 p-5">
                <span>
                  <span class="block text-base font-semibold leading-snug text-white line-clamp-2">{{ p.title }}</span>
                  <span class="mt-2 block text-xs text-blue-100">{{ [p.category, p.location || p.county].filter(Boolean).join(' · ') }}</span>
                </span>
                <span class="grid size-9 shrink-0 place-items-center rounded-full border border-white/70 text-white"><Icon name="arrow" class="size-4" /></span>
              </div>
            </router-link>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// QUOTE REQUEST: three steps.
import { computed, ref, reactive, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { useSite, useContent, imageSet, whatsappLink } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { useSubmit } from '../composables/useSubmit.js';
import { visitInfo, dataLayer } from '../composables/useVisitor.js';

const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const services = computed(() => [...site.value.services.map((s) => s.title), 'Not sure yet']);
const crumbs = [['Get a quote', '/get-a-quote']];
const heroImage = computed(() => banner.value?.image || '/brand/hero-1280.webp');
const howItWorks = [
  { title: 'Tell us about the project', text: 'The service, the type of property and where it is. Attach drawings or photos if you have them.', icon: 'pencil' },
  { title: 'We review and call you', text: 'An engineer looks at your request and calls you, usually within one working day, to understand the details.', icon: 'phone' },
  { title: 'Site visit and quotation', text: 'Where needed we visit the site, then send a clear, itemised quotation you can compare and plan with.', icon: 'calculator' },
];
const promises = ['No obligation: the quote is free', 'Your details are only used to reply to you', 'Projects across Kenya, from our Kitengela office'];
const projects = await useContent('/api/public/projects');
const recent = computed<any[]>(() => (projects.value.items || []).filter((p: any) => p.image).slice(0, 3));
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
