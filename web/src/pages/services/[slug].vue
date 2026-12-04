<template>
  <div>
    <!-- ═══════════════ PAGE HERO ═══════════════ -->
    <section class="relative overflow-hidden border-b border-border bg-background">
      <img v-if="service.hero_image || service.image" :src="service.hero_image || service.image" :srcset="imageSet(service.hero_image || service.image)" sizes="100vw" :alt="service.hero_image ? service.hero_image_alt : service.image_alt || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 h-full w-full object-cover lg:w-2/3" />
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
        <span class="inline-flex text-[11px] font-bold tracking-[0.12em] uppercase text-primary mb-4">Our services</span>
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">{{ service.title }}</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">{{ service.excerpt }}</p>
        <router-link to="/get-a-quote" class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50 mt-8">Get a quote <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
      </div>
    </section>
    <!-- ═══════════════ SERVICE DETAILS AND ENQUIRY FORM ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl grid gap-10 lg:grid-cols-[1fr_22rem]">
        <article>
          <img v-if="service.hero_image && service.image" :src="service.image" :srcset="imageSet(service.image)" sizes="(min-width: 1024px) 720px, 100vw" :alt="service.image_alt" width="1280" height="720" class="mb-8 aspect-video w-full rounded-2xl object-cover shadow-lg" />
          <div class="prose-pv" v-html="service.body"></div>
        </article>
        <aside class="space-y-5 self-start lg:sticky lg:top-24">
          <div class="rounded-2xl bg-card border border-border shadow-sm p-6">
            <h2 class="mb-4 text-lg font-bold text-foreground">Ask about this service</h2>
            <ContactForm :key="service.slug" :service="service.title" />
          </div>
          <nav aria-label="Other services" class="rounded-2xl bg-card border border-border shadow-sm p-6">
            <h2 class="text-sm font-bold text-foreground">Other services</h2>
            <ul class="mt-3 space-y-2 text-sm">
              <li v-for="s in others" :key="s.slug"><router-link :to="`/services/${s.slug}`" class="text-muted-foreground hover:text-primary">{{ s.title }}</router-link></li>
            </ul>
          </nav>
        </aside>
      </div>
    </section>
    <!-- ═══════════════ FREQUENTLY ASKED QUESTIONS ═══════════════ -->
    <section v-if="service.faqs.length" class="py-16 md:py-24 bg-muted/40">
      <div class="container mx-auto px-6 max-w-6xl">
        <div class="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p class="text-primary text-xs font-semibold tracking-widest uppercase mb-3">FAQ</p>
            <h2 class="text-2xl md:text-3xl font-bold text-foreground leading-tight tracking-tight">Frequently asked questions</h2>
          </div>
        </div>
        <div class="grid gap-3">
          <details v-for="faq in service.faqs" :key="faq.question" class="group bg-card border border-border rounded-xl shadow-sm">
            <summary class="flex cursor-pointer list-none items-center justify-between gap-6 px-6 py-4 text-sm font-medium text-foreground">
              {{ faq.question }}<Icon name="chevron" class="w-5 h-5 shrink-0 text-muted-foreground transition group-open:rotate-180" />
            </summary>
            <p class="px-6 pb-5 text-muted-foreground text-sm leading-relaxed">{{ faq.answer }}</p>
          </details>
        </div>
      </div>
    </section>
    <!-- ═══════════════ RELATED PROJECTS ═══════════════ -->
    <section v-if="service.projects.length" class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl">
        <div class="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p class="text-primary text-xs font-semibold tracking-widest uppercase mb-3">Our work</p>
            <h2 class="text-2xl md:text-3xl font-bold text-foreground leading-tight tracking-tight">Related projects</h2>
          </div>
          <router-link to="/projects" class="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4 shrink-0">View all projects <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <router-link v-for="p in service.projects" :key="p.slug" :to="`/projects/${p.slug}`" class="group block rounded-2xl bg-card border border-border shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <div class="aspect-[4/3] bg-muted overflow-hidden">
              <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" :alt="p.image_alt || p.title" width="640" height="480" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div class="p-5">
                <p class="text-xs font-semibold text-primary mb-2">{{ p.category }}<template v-if="p.county"> · {{ p.county }}</template><template v-if="p.project_status === 'proposed'"> · Proposed design</template><template v-else-if="p.project_status === 'ongoing'"> · Ongoing</template></p>
                <h3 class="text-base font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">{{ p.title }}</h3>
            </div>
          </router-link>
        </div>
      </div>
    </section>
    <!-- ═══════════════ RELATED READING ═══════════════ -->
    <section v-if="service.posts.length" class="py-16 md:py-24 bg-muted/40">
      <div class="container mx-auto px-6 max-w-6xl">
        <div class="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p class="text-primary text-xs font-semibold tracking-widest uppercase mb-3">From the blog</p>
            <h2 class="text-2xl md:text-3xl font-bold text-foreground leading-tight tracking-tight">Related reading</h2>
          </div>
          <router-link to="/blog" class="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4 shrink-0">View all articles <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <router-link v-for="p in service.posts" :key="p.slug" :to="`/blog/${p.slug}`" class="group block rounded-2xl bg-card border border-border shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <div class="aspect-[4/3] bg-muted overflow-hidden">
              <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" :alt="''" width="640" height="480" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div class="p-5">
                <p class="text-xs font-semibold text-primary mb-2">{{ p.category }} · {{ formatDate(p.publish_at) }}</p>
                <h3 class="text-base font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">{{ p.title }}</h3>
                <p class="text-muted-foreground text-sm leading-relaxed line-clamp-3">{{ p.excerpt }}</p>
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
  </div>
</template>

<script setup lang="ts">
// ONE SERVICE. The words and photos come from Dashboard > Services.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet, formatDate } from '../../composables/useSite.js';
import { usePageSeo, faqSchema } from '../../composables/useSeo.js';
import { useRuntimeConfig } from '../../composables/nuxt-compat.js';

const route = useRoute();
const service = await useContent(`/api/public/services/${encodeURIComponent(route.params.slug as string)}`);
const { data: site } = await useSite();
const banner = computed(() => null);
const others = computed(() => site.value.services.filter((s: any) => s.slug !== service.value.slug));
const base = useRuntimeConfig().public.siteUrl;
const crumbs = [['Services', '/services'], [service.value.title, route.path]];

usePageSeo({
  title: service.value.seo_title || service.value.title,
  description: service.value.seo_description || service.value.excerpt,
  image: service.value.image,
  crumbs,
  schema: [
    { '@type': 'Service', name: service.value.title, description: service.value.excerpt, provider: { '@id': `${base}/#business` }, areaServed: 'Kenya' },
    ...(service.value.faqs.length ? [faqSchema(service.value.faqs)] : []),
  ],
});
</script>
