<template>
  <div>
    <!-- ═══════════════ PAGE HERO ═══════════════ -->
    <section class="st-hero relative isolate overflow-hidden">
      <img v-if="industry.image" :src="industry.image" :srcset="imageSet(industry.image)" sizes="100vw" :alt="industry.image_alt || industry.title || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover" />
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
        <span class="inline-flex text-[11px] font-bold tracking-[0.12em] uppercase text-[#cfe9fb] mb-4">Industries we serve</span>
        <h1 class="text-3xl md:text-[2.75rem] font-semibold leading-[1.15] tracking-tight text-white mb-5 max-w-3xl">{{ industry.title }}</h1>
        <p class="text-blue-50 text-sm md:text-base leading-relaxed max-w-lg">{{ industry.excerpt }}</p>
        <router-link to="/get-a-quote" class="inline-flex items-center justify-center gap-2 st-btn transition-all disabled:opacity-50 mt-8">Get a free quote <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
      </div>
    </section>
    <!-- ═══════════════ ABOUT THIS INDUSTRY ═══════════════ -->
    <section class="py-16 md:py-24 st-light">
      <div class="container mx-auto px-6 max-w-3xl">
        <article class="prose-pv" v-html="industry.body"></article>
      </div>
    </section>
    <!-- ═══════════════ OTHER INDUSTRIES ═══════════════ -->
    <section v-if="industry.others.length" class="py-16 md:py-24 bg-muted/40">
      <div class="container mx-auto px-6 max-w-6xl">
        <div class="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p class="text-primary text-xs font-semibold tracking-widest uppercase mb-3">More industries</p>
            <h2 class="text-2xl md:text-3xl font-bold text-foreground leading-tight tracking-tight">Other work we do</h2>
          </div>
          <router-link to="/industries" class="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4 shrink-0">View all <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <router-link v-for="i in industry.others" :key="i.slug" :to="`/industries/${i.slug}`" class="group block rounded-2xl bg-card border border-border shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <div class="aspect-[4/3] bg-muted overflow-hidden">
              <img v-if="i.image" :src="i.image" :srcset="imageSet(i.image)" sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" :alt="i.image_alt || ''" width="640" height="480" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div class="p-5">
                <h3 class="text-base font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">{{ i.title }}</h3>
                <p class="text-muted-foreground text-sm leading-relaxed line-clamp-3">{{ i.excerpt }}</p>
            </div>
          </router-link>
        </div>
      </div>
    </section>
    <!-- ═══════════════ FINAL CTA ═══════════════ -->
    <section class="border-t border-border bg-muted/50">
      <div class="text-center px-6 py-12">
        <h2 class="text-2xl font-bold text-foreground leading-tight tracking-tight mb-2">Ready to talk about your project?</h2>
        <p class="text-sm text-muted-foreground leading-relaxed mb-6 max-w-xl mx-auto">Tell us what you want to build, repair or protect.</p>
        <div class="flex flex-wrap items-center justify-center gap-4">
          <router-link to="/get-a-quote" class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50">Get a Quote <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like to discuss a project.')" target="_blank" rel="noopener" class="inline-flex items-center px-7 py-3 border border-primary text-primary text-sm font-semibold rounded-md hover:bg-primary hover:text-white transition-all">WhatsApp us</a>
        </div>
      </div>
    </section>

    <!-- ═══════════════ COMPANY PROFILE: TURN THE PAGES, DOWNLOAD OR SHARE ═══════════════ -->
    <CompanyProfileBook heading="Our company profile, page by page" light />
  </div>
</template>

<script setup lang="ts">
// ONE INDUSTRY. The words and photo come from Dashboard > Industries.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';

const route = useRoute();
const industry = await useContent(`/api/public/industries/${encodeURIComponent(String(route.params.slug))}`);
const { data: site } = await useSite();
const banner = computed(() => null);
const crumbs = [['Industries', '/industries'], [industry.value.title, route.path]];
usePageSeo({
  title: industry.value.seo_title || `${industry.value.title} Construction | Pawil Ventures`,
  description: industry.value.seo_description || industry.value.excerpt,
  image: industry.value.image, crumbs,
});
</script>
