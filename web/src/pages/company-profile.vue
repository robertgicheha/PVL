
<template>
  <div>
    <!-- ═══════════════ PAGE HERO ═══════════════ -->
    <section class="st-hero relative isolate overflow-hidden">
      <img v-if="banner?.image" :src="banner?.image" :srcset="imageSet(banner?.image)" sizes="100vw" :alt="banner?.alt || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover" />
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
      <div class="mx-auto w-full max-w-6xl px-6 flex min-h-[22rem] flex-col justify-center py-14 lg:min-h-[26rem]">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-blue-100">
          <ol class="flex flex-wrap gap-2">
            <li><router-link to="/" class="hover:underline underline-offset-2">Home</router-link> /</li>
            <li v-for="([name, to], i) in crumbs" :key="to">
              <router-link v-if="i < crumbs.length - 1" :to="to" class="hover:underline underline-offset-2">{{ name }} /</router-link>
              <span v-else aria-current="page" class="font-semibold text-white">{{ name }}</span>
            </li>
          </ol>
        </nav>
        <span v-if="banner?.eyebrow" class="inline-flex text-[11px] font-bold tracking-[0.12em] uppercase text-[#cfe9fb] mb-4">{{ banner?.eyebrow }}</span>
        <h1 class="text-3xl md:text-[2.75rem] font-semibold leading-[1.15] tracking-tight text-white mb-5 max-w-3xl">Company profile</h1>
        <p class="text-blue-50 text-sm md:text-base leading-relaxed max-w-lg">Tell us where to reach you and read our profile, page by page.</p>
      </div>
    </section>
    <!-- ═══════════════ DOWNLOAD FORM ═══════════════ -->
    <!-- Company profile -->
    <section class="py-16 md:py-24 st-light">
      <div class="container mx-auto px-6 max-w-2xl">
        <div v-if="!site.hasProfile" class="rounded-2xl bg-card border border-border shadow-sm p-8 text-center">
          <p>Our company profile will be available here soon.</p>
          <RouterLink to="/contact" class="btn-brand mt-5">Ask us for it</RouterLink>
        </div>
        <div v-else class="space-y-6">
          <FlipBook v-if="profileFile" :url="profileFile" title="Pawil Ventures company profile" />
          <FormSuccess v-if="done" :reference="done.ref" title="Thank you. We have your details." />
          <form v-else class="rounded-2xl bg-card border border-border shadow-sm relative space-y-4 p-6 sm:p-8" @submit.prevent="send">
            <p class="text-sm text-muted-foreground">Leave your details if you would like us to follow up.</p>
            <ContactFields :model-value="form" :errors="errors" phone-optional />
            <HoneypotField v-model="form.website" />
            <TurnstileBox ref="box" v-model="turnstile" />
            <button class="btn-brand w-full" :disabled="busy">Send details</button>
          </form>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// COMPANY PROFILE DOWNLOAD.
import { computed, ref, reactive } from 'vue';
import { useRoute } from 'vue-router';
import { useSite, useApi, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { useSubmit } from '../composables/useSubmit.js';
import { dataLayer } from '../composables/useVisitor.js';
import FlipBook from '../components/FlipBook.vue';

const { data: site } = await useSite();
const { data: profile } = await useApi('/api/public/downloads/company-profile');
const profileFile = computed(() => profile.value?.file || '');
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const crumbs = [['Company profile', '/company-profile']];
usePageSeo({ title: 'Read Company Profile | Pawil Ventures', description: 'Read the Pawil Ventures Limited company profile, page by page.', crumbs, noindex: !site.value.hasProfile });
const form = reactive({ name: '', phone: '', email: '', consent: false, website: '' });
const turnstile = ref('');
const box = ref(null);
const done = ref(null);
const { busy, message, errors, submit } = useSubmit();
async function send() {
  const result = await submit('/api/profile-request', { ...form, ...visitInfo(), turnstile: turnstile.value });
  box.value?.reset();
  if (result) {
    done.value = result;
    dataLayer('generate_lead', { lead_type: 'company_profile' });
  }
}
</script>
