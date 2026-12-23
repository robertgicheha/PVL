<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <AboutHero :title="page.title" :excerpt="page.excerpt" :image="heroImage" :image-alt="page.hero_image_alt || ''" :crumbs="crumbs" :button="{ label: page.cta_label || 'Send a message', to: page.cta_url || '#more' }" />

    <!-- ═══════════════ THREE WAYS TO REACH US (overlapping the hero) ═══════════════ -->
    <AboutCards :cards="cards" />

    <!-- ═══════════════ CONTACT DETAILS AND FORM ═══════════════ -->
    <section id="more" class="st-light scroll-mt-20">
      <div class="mx-auto grid w-full max-w-6xl gap-10 px-6 py-14 md:py-16 lg:grid-cols-2">
        <div class="space-y-6">
          <h2 class="st-title">Visit or reach us</h2>
          <dl class="grid gap-5 border border-border bg-card p-6 text-sm text-muted-foreground shadow-sm sm:grid-cols-2">
            <div class="relative pl-9"><dt class="font-semibold text-foreground"><Icon name="pin" class="absolute left-0 top-0 size-6 text-primary" />Office</dt><dd class="mt-1">{{ site.address }}</dd></div>
            <div class="relative pl-9"><dt class="font-semibold text-foreground"><Icon name="calendar" class="absolute left-0 top-0 size-6 text-primary" />Office hours</dt><dd class="mt-1">{{ site.hours }}</dd></div>
            <div class="relative pl-9"><dt class="font-semibold text-foreground"><Icon name="phone" class="absolute left-0 top-0 size-6 text-primary" />Phone</dt><dd class="mt-1"><a class="font-semibold text-primary" :href="`tel:${site.phone?.replace(/\s/g, '')}`">{{ site.phone }}</a></dd></div>
            <div class="relative pl-9"><dt class="font-semibold text-foreground"><Icon name="mail" class="absolute left-0 top-0 size-6 text-primary" />Email</dt><dd class="mt-1 break-all"><a class="font-semibold text-primary" :href="`mailto:${site.email}`">{{ site.email }}</a></dd></div>
          </dl>
          <p class="text-sm text-muted-foreground">Outside office hours, request a callback or send a WhatsApp message and we will reply on the next working day.</p>
          <MapEmbed />
        </div>
        <div class="self-start border border-border bg-card p-6 shadow-sm sm:p-8">
          <div class="keep-cols mb-6 grid grid-cols-2 gap-2" role="group" aria-label="Enquiry type">
            <button v-for="[value, label] in modes" :key="value" type="button" class="border px-4 py-2.5 text-sm font-semibold" :class="mode === value ? 'bg-primary border-primary text-white' : 'bg-card border-border text-foreground'" :aria-pressed="mode === value" @click="mode = value">{{ label }}</button>
          </div>
          <ContactForm :key="mode" :type="mode" />
        </div>
      </div>
    </section>

    <!-- ═══════════════ WHERE WE WORK ═══════════════ -->
    <section v-if="site.locations?.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <div class="flex flex-wrap items-center gap-x-10 gap-y-3">
          <h2 class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Where we work</h2>
          <p class="max-w-lg grow basis-72 text-xs leading-relaxed text-blue-100">Our office is in Kitengela. We take on projects in these areas and across Kenya.</p>
          <router-link to="/locations" class="inline-flex items-center gap-2 text-xs font-bold text-white hover:underline">All locations <Icon name="arrow" class="size-4" /></router-link>
        </div>
        <ul class="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="l in site.locations" :key="l.slug">
            <router-link :to="`/locations/${l.slug}`" class="st-card flex items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-white hover:bg-white/10">{{ l.title }}<Icon name="arrow" class="size-4 shrink-0" /></router-link>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════ PAGE TEXT (Dashboard > Pages > Contact) ═══════════════ -->
    <AboutText :page="page" heading="Getting in touch with Pawil Ventures" :image="photo(10).image" :image-alt="photo(10).alt" />

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <AboutCta title="Ready to start?" text="Book a site visit and meet our team at your plot or premises." label="Book a visit" to="/book-a-visit" message="Hello Pawil Ventures, I would like to make an enquiry." />
  </div>
</template>

<script setup lang="ts">
// CONTACT PAGE. About-page layout. Address, phone and hours: Dashboard > Settings. Words: Dashboard > Pages > Contact.
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { usePage, useSite, whatsappLink } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { usePagePhotos } from '../composables/usePagePhotos.js';

const { data: site } = await useSite();
const route = useRoute();
const page = await usePage('contact', { title: 'Contact us' });
const { photo } = await usePagePhotos();
const mode = ref('contact');
const modes = [['contact', 'Send a message'], ['callback', 'Request a callback']];
const crumbs = [['Contact', route.path]];
usePageSeo({
  title: page.value.seo_title || 'Contact Pawil Ventures | Kitengela & Nairobi', description: page.value.seo_description || page.value.excerpt,
  image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs,
});
const heroImage = computed(() => page.value.hero_image || photo(6).image);
const cards = computed(() => [
  { title: 'Call our office', text: `Speak to our team on ${site.value.phone}. ${site.value.hours}.`, image: photo(0).image, icon: 'phone', href: `tel:${site.value.phone?.replace(/\s/g, '')}`, label: 'Call now' },
  { title: 'WhatsApp us', text: 'Send photos, drawings or a voice note of your project. It is often the quickest way to get an answer.', image: photo(1).image, icon: 'message', href: whatsappLink(site.value.whatsapp, 'Hello Pawil Ventures, I would like to make an enquiry.'), label: 'Open WhatsApp' },
  { title: 'Visit our office', text: `${site.value.address}. Book a time so the right person is there to meet you.`, image: photo(2).image, icon: 'pin', to: '/book-a-visit', label: 'Book a visit' },
]);
</script>
