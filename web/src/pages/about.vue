<template>
  <div class="st-page">
    <!-- ═══════════════ HERO (photo and words from Dashboard > Pages) ═══════════════ -->
    <section class="st-hero relative isolate overflow-hidden">
      <img :src="heroImage" :srcset="imageSet(heroImage)" sizes="100vw" :alt="page.hero_image_alt || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover" />
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
      <div class="mx-auto w-full max-w-6xl px-6 flex min-h-[30rem] flex-col justify-center pt-14 pb-40 lg:min-h-[36rem]">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-blue-100">
          <router-link to="/" class="hover:underline">Home</router-link> / <span aria-current="page" class="font-semibold text-white">{{ page.title }}</span>
        </nav>
        <h1 class="max-w-2xl text-4xl font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">{{ page.title }}</h1>
        <p class="mt-5 max-w-lg text-base leading-relaxed text-blue-50 sm:text-lg">{{ page.excerpt }}</p>
        <div class="mt-8"><a href="#more" class="st-btn">Learn More</a></div>
      </div>
    </section>

    <!-- ═══════════════ THREE FEATURE CARDS (overlapping the hero) ═══════════════ -->
    <section class="st-navy relative z-10 pb-14">
      <ul class="mx-auto w-full max-w-6xl px-6 -mt-28 grid gap-6 md:grid-cols-3">
        <li v-for="card in cards" :key="card.title" class="st-card flex flex-col">
          <div class="aspect-[16/10] overflow-hidden"><img :src="card.image" :srcset="imageSet(card.image)" sizes="(min-width: 768px) 360px, 100vw" alt="" width="640" height="400" loading="lazy" class="size-full object-cover" /></div>
          <div class="flex grow flex-col p-5">
            <div class="flex items-start justify-between gap-4">
              <h2 class="text-lg font-semibold leading-snug text-white">{{ card.title }}</h2>
              <Icon :name="card.icon" class="size-9 shrink-0 text-white" />
            </div>
            <p class="mt-3 grow text-xs leading-relaxed text-blue-100 line-clamp-4">{{ card.text }}</p>
            <router-link :to="card.to" class="st-btn-light mt-5">Discover More<span class="sr-only"> about {{ card.title }}</span></router-link>
          </div>
        </li>
      </ul>
    </section>

    <!-- ═══════════════ ABOUT US AND OUR EXPERTISE ═══════════════ -->
    <section id="more" class="st-light scroll-mt-20">
      <div class="mx-auto w-full max-w-6xl px-6 grid gap-12 py-14 md:py-16 lg:grid-cols-2">
        <div>
          <h2 class="st-title">About Us</h2>
          <img :src="photo(3).image" :srcset="imageSet(photo(3).image)" sizes="(min-width: 1024px) 540px, 100vw" :alt="photo(3).alt" width="1080" height="520" loading="lazy" class="mt-6 aspect-[2/1] w-full object-cover" />
          <div class="prose-pv mt-5 text-sm" v-html="text.intro"></div>
        </div>
        <div class="lg:border-l lg:border-border lg:pl-12">
          <h2 class="st-title">Our Expertise</h2>
          <ul class="mt-7 grid gap-x-6 gap-y-6 sm:grid-cols-2">
            <li v-for="item in expertise" :key="item.title" class="flex gap-3">
              <span class="grid size-11 shrink-0 place-items-center text-primary"><Icon :name="item.icon || 'check'" class="size-9" /></span>
              <span><span class="block text-sm font-semibold text-foreground">{{ item.title }}</span><span class="mt-1 block text-xs leading-relaxed text-muted-foreground">{{ item.text }}</span></span>
            </li>
          </ul>
          <router-link to="/locations" class="st-btn mt-8">Our Reach</router-link>
        </div>
      </div>
    </section>

    <!-- ═══════════════ FEATURED PROJECTS ═══════════════ -->
    <section v-if="featured.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <div class="flex flex-wrap items-center gap-x-10 gap-y-3">
          <h2 class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Featured Projects</h2>
          <p class="max-w-lg grow basis-72 text-xs leading-relaxed text-blue-100">Construction work, current projects and proposed designs from our portfolio. Proposed designs are labelled.</p>
          <router-link to="/projects" class="inline-flex items-center gap-2 text-xs font-bold text-white hover:underline">View all projects <Icon name="arrow" class="size-4" /></router-link>
        </div>
        <ul class="mt-9 grid gap-6 md:grid-cols-3">
          <li v-for="p in featured" :key="p.slug">
            <router-link :to="`/${p.slug}`" class="st-card group flex h-full flex-col">
              <div class="aspect-[16/10] overflow-hidden"><img :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 768px) 360px, 100vw" :alt="p.image_alt || p.title" width="640" height="400" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
              <div class="flex grow items-end justify-between gap-4 p-5">
                <span>
                  <span class="block text-base font-semibold leading-snug text-white line-clamp-2">{{ p.title }}</span>
                  <span class="mt-2 block text-xs text-blue-100">{{ p.category }}<template v-if="p.county"> · {{ p.county }}</template><template v-if="p.project_status === 'proposed'"> · Proposed design</template></span>
                </span>
                <span class="grid size-9 shrink-0 place-items-center rounded-full border border-white/70 text-white"><Icon name="arrow" class="size-4" /></span>
              </div>
            </router-link>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════ FIGURES ═══════════════ -->
    <section class="st-light">
      <dl class="mx-auto w-full max-w-6xl px-6 grid grid-cols-2 gap-y-8 py-12 lg:grid-cols-4 lg:divide-x lg:divide-border">
        <div v-for="[number, label] in figures" :key="label" class="flex flex-col-reverse px-4 text-center">
          <dt class="mt-1 text-xs text-muted-foreground">{{ label }}</dt>
          <dd class="text-3xl font-semibold text-primary tabular-nums">{{ number }}</dd>
        </div>
      </dl>
    </section>

    <!-- ═══════════════ COMPANY PROFILE: TURN THE PAGES, DOWNLOAD OR SHARE ═══════════════ -->
    <CompanyProfileBook heading="Our company profile, page by page" />

    <!-- ═══════════════ PAGE TEXT (from Dashboard > Pages) ═══════════════ -->
    <BuiltPage v-if="page.builder_html" :html="page.builder_html" />
    <section v-else-if="text.parts.length || (showIntro && text.intro)" class="bg-background">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <div v-if="showIntro && text.intro" class="prose-pv max-w-3xl" v-html="text.intro"></div>
        <div v-if="text.parts.length" class="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <article v-for="(part, i) in text.parts" :key="i" class="border border-border bg-card p-6">
            <div class="prose-pv text-sm [&>h2]:mt-0 [&>h2]:border-b [&>h2]:border-line [&>h2]:pb-3 [&>h2]:text-lg" v-html="part"></div>
          </article>
        </div>
      </div>
    </section>

    <!-- ═══════════════ VISION, MISSION AND VALUES ═══════════════ -->
    <section v-if="blocks.values?.length" class="st-navy">
      <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
        <h2 class="text-3xl font-semibold tracking-tight text-white">Vision, Mission &amp; Values</h2>
        <ul class="mt-8 grid gap-6 md:grid-cols-3">
          <li v-for="v in blocks.values" :key="v.title" class="st-card p-6">
            <Icon :name="v.icon || 'check'" class="size-9 text-white" />
            <h3 class="mt-4 text-base font-semibold text-white">{{ v.title }}</h3>
            <p class="mt-2 text-xs leading-relaxed text-blue-100">{{ v.text }}</p>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════ OUR TEAM ═══════════════ -->
    <section v-if="team.length" class="st-light">
      <div class="mx-auto w-full max-w-6xl px-6 flex flex-wrap items-center justify-between gap-5 py-12">
        <h2 class="st-title">The people behind the projects</h2>
        <router-link to="/team" class="st-btn">Meet the team</router-link>
      </div>
    </section>

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <section class="st-navy border-t border-white/10">
      <div class="mx-auto w-full max-w-6xl px-6 flex flex-wrap items-center justify-between gap-6 py-12">
        <div>
          <h2 class="text-2xl font-semibold text-white">Ready to talk about your project?</h2>
          <p class="mt-2 text-sm text-blue-100">Tell us what you want to build, repair or protect.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <router-link to="/get-a-quote" class="st-btn">Get a Quote</router-link>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like to discuss a project.')" target="_blank" rel="noopener" class="st-btn-light">WhatsApp us</a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// ABOUT PAGE. Edit the sections in the template above. Shared colours and buttons: assets/css/stratech.css.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, usePage, useSite, whatsappLink, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import CompanyProfileBook from '../components/CompanyProfileBook.vue';

const { data: site } = await useSite();
const route = useRoute();
const page = await usePage('about', { title: 'About us' });
const blocks = await useContent('/api/public/blocks');
const projects = await useContent('/api/public/projects');
const crumbs = [[page.value.title, route.path]];
usePageSeo({ title: page.value.seo_title || page.value.title, description: page.value.seo_description || page.value.excerpt, image: page.value.og_image || page.value.hero_image, canonical: page.value.canonical_url, noindex: Boolean(page.value.noindex), crumbs });

// ── Pictures ──
const heroImage = computed(() => page.value.hero_image || '/brand/hero-1280.webp');
const pictured = computed<any[]>(() => (projects.value.items || []).filter((p: any) => p.image));
function photo(index: number) {
  const p = pictured.value[index] || pictured.value[0];
  return { image: p?.image || '/brand/hero-1280.webp', alt: p?.image_alt || p?.title || '' };
}
const featured = computed(() => pictured.value.slice(0, 3));

// The page text is split at each <h2>: the opening paragraphs, then one box per heading.
const text = computed(() => {
  const [intro = '', ...parts] = String(page.value.body || '').split(/(?=<h2)/i);
  return /^\s*<h2/i.test(intro) ? { intro: '', parts: [intro, ...parts] } : { intro, parts };
});
const team = await useContent('/api/public/team');
const showIntro = false; // the opening paragraphs already sit under "About Us"

// The three cards under the hero: choose the services by their address.
const cardSlugs = ['civil-engineering', 'building-contractor', 'construction-management'];
const cardIcons = ['map', 'building', 'calendar'];
const cards = computed(() => cardSlugs.map((slug, i) => {
  const s = site.value.services.find((x: any) => x.slug === slug) || site.value.services[i];
  return s && { title: s.title, text: s.excerpt, image: s.image || photo(i).image, icon: cardIcons[i], to: `/services/${s.slug}` };
}).filter(Boolean) as any[]);

// Dashboard > CMS > Content blocks > Cards and blocks (group: expertise).
const expertise = computed<any[]>(() => (blocks.value.expertise || blocks.value.why || []).slice(0, 4));
const figures = computed(() => [
  [site.value.counts.projects, 'Projects in our portfolio'], [site.value.services.length, 'Construction services'],
  [site.value.counts.counties, 'Counties with projects'], [site.value.industries.length, 'Industries served'],
]);
</script>
