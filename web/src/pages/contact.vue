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
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">Contact us</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">Send a message, call, or ask us to call you back.</p>
      </div>
    </section>
    <!-- ═══════════════ CONTACT DETAILS AND FORM ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl grid gap-10 lg:grid-cols-2">
        <div class="space-y-5">
          <h2 class="text-2xl font-bold text-foreground">Visit or reach us</h2>
          <dl class="rounded-2xl bg-card border border-border shadow-sm space-y-4 p-6 text-sm text-muted-foreground">
            <div><dt class="font-bold text-foreground">Address</dt><dd>{{ site.address }}</dd></div>
            <div><dt class="font-bold text-foreground">Phone</dt><dd><a class="font-semibold text-primary" :href="`tel:${site.phone?.replace(/\s/g, '')}`">{{ site.phone }}</a></dd></div>
            <div><dt class="font-bold text-foreground">Email</dt><dd><a class="font-semibold text-primary" :href="`mailto:${site.email}`">{{ site.email }}</a></dd></div>
            <div><dt class="font-bold text-foreground">Office hours</dt><dd>{{ site.hours }}. Outside these hours, request a callback or send a WhatsApp message.</dd></div>
          </dl>
          <a class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50" target="_blank" rel="noopener" :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like to make an enquiry.')">Chat on WhatsApp</a>
          <MapEmbed />
        </div>
        <div class="rounded-2xl bg-card border border-border shadow-sm self-start p-6 sm:p-8">
          <div class="mb-6 grid grid-cols-2 gap-2" role="group" aria-label="Enquiry type">
            <button v-for="[value, label] in modes" :key="value" type="button" class="rounded-md border px-4 py-2.5 text-sm font-semibold" :class="mode === value ? 'bg-primary border-primary text-white' : 'bg-card border-border text-foreground'" :aria-pressed="mode === value" @click="mode = value">{{ label }}</button>
          </div>
          <ContactForm :key="mode" :type="mode" />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// CONTACT PAGE. Address, phone and hours come from Dashboard > Settings.
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useSite, whatsappLink, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';

const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const mode = ref('contact');
const modes = [['contact', 'Send a message'], ['callback', 'Request a callback']];
const crumbs = [['Contact', '/contact']];
usePageSeo({ title: 'Contact Pawil Ventures | Kitengela & Nairobi', description: 'Call, WhatsApp or email Pawil Ventures. Office at Janla Building, Namanga Road, Kitengela. Request a callback any time.', crumbs });
</script>
