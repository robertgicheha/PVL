<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <AboutHero :title="page.title" :excerpt="page.excerpt" :image="heroImage" :image-alt="page.hero_image_alt || ''" :crumbs="crumbs" :eyebrow="page.eyebrow || ''" :button="{ label: page.cta_label || 'Read the page', to: page.cta_url || '#more' }" />

    <!-- ═══════════════ THREE CARDS (overlapping the hero) ═══════════════ -->
    <AboutCards :cards="cards" />

    <!-- ═══════════════ PAGE TEXT ═══════════════ -->
    <div id="more" class="scroll-mt-20">
      <BuiltPage v-if="page.builder_html" :html="page.builder_html" />

      <!-- Short page: lead text and cards -->
      <section v-else-if="page.body && layout.cards" class="st-light">
        <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
          <div v-if="layout.intro" class="grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <h2 class="st-title">{{ page.title }}</h2>
              <div class="prose-pv mt-5 text-sm [&>:first-child]:mt-0" v-html="layout.intro" />
            </div>
            <img :src="photo(7).image" :srcset="imageSet(photo(7).image)" sizes="(min-width: 1024px) 560px, 100vw" :alt="photo(7).alt" width="1080" height="720" loading="lazy" class="aspect-[3/2] w-full object-cover" />
          </div>
          <div class="grid gap-5 md:grid-cols-2" :class="layout.intro && 'mt-10'">
            <article v-for="part in layout.parts" :key="part.id" class="border border-border bg-card p-6 sm:p-7">
              <div class="prose-pv text-sm [&>h2]:mt-0 [&>h2]:border-b [&>h2]:border-line [&>h2]:pb-3 [&>h2]:text-lg" v-html="part.html" />
            </article>
          </div>
        </div>
      </section>

      <!-- Long page (privacy, terms): contents beside the text -->
      <section v-else-if="page.body" class="st-light">
        <div class="mx-auto grid w-full max-w-6xl gap-8 px-6 py-14 md:py-16 lg:grid-cols-[17rem_1fr] lg:gap-10">
          <aside class="space-y-5 self-start lg:sticky lg:top-24">
            <nav v-if="layout.parts.length > 1" aria-label="On this page" class="border border-border bg-card p-5">
              <h2 class="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">On this page</h2>
              <ol class="mt-3 space-y-2 text-sm">
                <li v-for="(part, i) in layout.parts" :key="part.id" class="flex gap-2"><span class="w-5 shrink-0 text-xs text-primary tabular-nums">{{ i + 1 }}.</span><a :href="`#${part.id}`" class="text-foreground hover:text-primary">{{ part.title }}</a></li>
              </ol>
            </nav>
            <div class="st-navy p-5 text-sm text-white">
              <p class="font-semibold">Questions about this page?</p>
              <p class="mt-1 text-xs leading-relaxed text-blue-100">Write to us and we will answer within one working day.</p>
              <router-link to="/contact" class="st-btn mt-4 w-full">Contact us</router-link>
            </div>
          </aside>
          <article class="border border-border bg-card p-6 sm:p-10">
            <p v-if="page.updated_at" class="mb-6 text-xs text-muted-foreground">Last updated {{ formatDate(page.updated_at) }}</p>
            <div class="prose-pv max-w-none [&>:first-child]:mt-0" v-html="layout.html" />
          </article>
        </div>
      </section>
    </div>

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <AboutCta />
  </div>
</template>

<script setup lang="ts">
// TEXT PAGES (privacy, terms and pages added in the dashboard), in the About-page layout. Words: Dashboard > Pages.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, imageSet, formatDate } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { usePagePhotos } from '../composables/usePagePhotos.js';

// Short pages become an opening paragraph and a row of cards (one per heading); long pages (privacy, terms) get a
// contents list beside the text.
const props = defineProps<{ slug: string }>();
const route = useRoute();
const page = await useContent(`/api/public/pages/${encodeURIComponent(props.slug)}`);
const { photo } = await usePagePhotos();
const crumbs = [[page.value.title, route.path]];
usePageSeo({ title: page.value.seo_title || page.value.title, description: page.value.seo_description || page.value.excerpt, image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs });

const legal = ['privacy-policy', 'terms-and-conditions'].includes(props.slug);
const layout = computed(() => {
  const body: string = page.value.body || '';
  const first = body.search(/<h2/i);
  const intro = first === -1 ? body : body.slice(0, first);
  const parts = (first === -1 ? [] : body.slice(first).split(/(?=<h2)/i)).filter(Boolean).map((html, i) => ({
    id: `part-${i + 1}`,
    title: (html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || '').replace(/<[^>]+>/g, ''),
    html: html.replace(/<h2/i, `<h2 id="part-${i + 1}" class="scroll-mt-24"`),
  }));
  return { intro, parts, html: intro + parts.map((p) => p.html).join(''), cards: !legal && parts.length >= 2 && parts.length <= 6 && body.length < 4500 };
});

const heroImage = computed(() => page.value.hero_image || photo(props.slug.length).image);
const other = props.slug === 'privacy-policy'
  ? { title: 'Terms of use', text: 'The rules for using this website, our quotations, estimates and the content we publish.', to: '/terms', icon: 'file' }
  : { title: 'Privacy policy', text: 'What personal data we collect through this website, why we keep it and how to ask us to delete it.', to: '/privacy', icon: 'shield' };
const cards = computed(() => [
  { title: 'Contact us', text: 'Questions about this page, your data or a project? Call, WhatsApp or send us a message.', image: photo(0).image, icon: 'mail', to: '/contact', label: 'Contact us' },
  { ...other, image: photo(1).image, label: 'Read more' },
  { title: 'Frequently asked questions', text: 'Answers about our services, quotations, site visits, office hours and where we work.', image: photo(2).image, icon: 'message', to: '/faq', label: 'Read the FAQs' },
]);
</script>
