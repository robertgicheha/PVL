<template>
  <div class="st-page">
    <!-- ═══════════════ HERO ═══════════════ -->
    <section class="st-hero relative isolate overflow-hidden">
      <img :src="heroImage" :srcset="imageSet(heroImage)" sizes="100vw" :alt="banner?.alt || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover" />
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
      <div class="mx-auto flex min-h-[26rem] w-full max-w-6xl flex-col justify-center px-5 pt-12 sm:px-6 lg:min-h-[32rem]" :class="featured.length ? 'pb-40' : 'pb-16'">
        <nav aria-label="Breadcrumb" class="mb-5 text-xs text-blue-100">
          <router-link to="/" class="hover:underline">Home</router-link> / <span aria-current="page" class="font-semibold text-white">Projects</span>
        </nav>
        <p v-if="banner?.eyebrow" class="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">{{ banner.eyebrow }}</p>
        <h1 class="max-w-2xl text-[2rem] font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">Our construction projects</h1>
        <p class="mt-4 max-w-lg text-[0.95rem] leading-relaxed text-blue-50 sm:text-lg">Homes, offices, fit-outs, industrial works and waterproofing across {{ countyCount }} counties in Kenya. Proposed designs are labelled.</p>
        <div class="mt-7"><a href="#list" class="st-btn">Browse by location</a></div>
      </div>
    </section>

    <!-- ═══════════════ FEATURED PROJECTS (overlapping the hero) ═══════════════ -->
    <section v-if="featured.length" class="st-navy relative z-10 pb-12">
      <ul class="mx-auto -mt-28 grid w-full max-w-6xl gap-5 px-5 sm:px-6 md:grid-cols-3">
        <li v-for="p in featured" :key="p.slug">
          <router-link :to="`/${p.slug}`" class="st-card group flex h-full flex-col">
            <div class="aspect-[16/10] overflow-hidden bg-black/20"><img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 768px) 360px, 100vw" :alt="p.image_alt || p.title" width="640" height="400" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
            <div class="flex grow items-end justify-between gap-4 p-5">
              <span>
                <span class="block text-base font-semibold leading-snug text-white line-clamp-2">{{ p.title }}</span>
                <span class="mt-2 block text-xs text-blue-100">{{ meta(p) }}</span>
              </span>
              <span class="grid size-9 shrink-0 place-items-center rounded-full border border-white/70 text-white"><Icon name="arrow" class="size-4" /></span>
            </div>
          </router-link>
        </li>
      </ul>
    </section>

    <!-- ═══════════════ FIGURES ═══════════════ -->
    <section class="st-light">
      <dl class="mx-auto grid w-full max-w-6xl grid-cols-2 gap-y-8 px-5 py-10 sm:px-6 lg:grid-cols-4 lg:divide-x lg:divide-border">
        <div v-for="[number, label] in figures" :key="label" class="flex flex-col-reverse px-4 text-center">
          <dt class="mt-1 text-xs text-muted-foreground">{{ label }}</dt>
          <dd class="text-3xl font-semibold tabular-nums text-primary">{{ number }}</dd>
        </div>
      </dl>
    </section>

    <!-- ═══════════════ PROJECTS BY LOCATION ═══════════════ -->
    <section id="list" class="scroll-mt-16 bg-background">
      <div class="mx-auto w-full max-w-6xl px-5 py-12 sm:px-6 md:py-16">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <h2 class="st-title">Projects by location</h2>
          <label class="flex items-center gap-2 text-xs text-muted-foreground">Service
            <select class="rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground" :value="query.category" @change="filter('category', ($event.target as HTMLSelectElement).value)">
              <option value="">All services</option>
              <option v-for="c in data?.categoryTotals || []" :key="c.category" :value="c.category">{{ c.category }} ({{ c.total }})</option>
            </select>
          </label>
        </div>
        <!-- County chips: scroll sideways on phones. -->
        <nav aria-label="Filter by county" class="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <button v-for="c in chips" :key="c.value" type="button" class="shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors" :aria-pressed="query.county === c.value"
            :class="query.county === c.value ? 'border-primary bg-primary text-white' : 'border-border bg-card text-foreground hover:border-primary'" @click="filter('county', c.value)">{{ c.label }}</button>
        </nav>
        <p class="sr-only" role="status">{{ data?.items.length || 0 }} projects</p>

        <div v-for="group in groups" :key="group.name" class="mt-10">
          <h3 class="flex items-baseline gap-3 border-b border-border pb-3 text-lg font-semibold text-foreground">
            <Icon name="pin" class="size-5 self-center text-primary" />{{ group.name }}<span class="text-xs font-normal text-muted-foreground">{{ group.items.length }} project{{ group.items.length === 1 ? '' : 's' }}</span>
          </h3>
          <ul class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="p in group.items" :key="p.slug">
              <router-link :to="`/${p.slug}`" class="group flex h-full flex-col overflow-hidden border border-border bg-card transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg">
                <div class="relative aspect-[16/10] overflow-hidden bg-muted">
                  <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" :alt="p.image_alt || p.title" width="640" height="400" loading="lazy" decoding="async" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <span v-if="stages[p.project_status]" class="absolute left-3 top-3 rounded-sm bg-[var(--st-deep)]/85 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white">{{ stages[p.project_status] }}</span>
                </div>
                <div class="flex grow flex-col p-5">
                  <p class="text-xs font-semibold text-primary">{{ p.category }}</p>
                  <h4 class="mt-1.5 text-base font-semibold leading-snug text-foreground line-clamp-2 group-hover:text-primary">{{ p.title }}</h4>
                  <p v-if="p.location || p.client_public" class="mt-auto flex items-center gap-1.5 pt-3 text-xs text-muted-foreground"><Icon name="pin" class="size-3.5" />{{ [p.location, p.client_public].filter(Boolean).join(' · ') }}</p>
                </div>
              </router-link>
            </li>
          </ul>
        </div>
        <p v-if="data && !data.items.length" class="mt-8 border border-border bg-card p-8 text-center text-foreground">No projects match those filters. <router-link to="/projects" class="font-semibold text-primary">Clear filters</router-link></p>
      </div>
    </section>

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <section class="st-navy">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-6">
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

    <!-- ═══════════════ COMPANY PROFILE: TURN THE PAGES, DOWNLOAD OR SHARE ═══════════════ -->
    <CompanyProfileBook heading="Our company profile, page by page" light />
  </div>
</template>

<script setup lang="ts">
// PROJECTS, grouped by county, with county and service filters. Same layout as the About page.
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useApi, useSite, whatsappLink, imageSet } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';

const { data: site } = await useSite();
const route = useRoute();
const router = useRouter();
const banner = computed(() => site.value.banners?.[route.path] || null);
const query = computed(() => ({ category: String(route.query.category || ''), county: String(route.query.county || '') }));
const { data } = await useApi('/api/public/projects', { query });
const filter = (key: string, value: string) => router.replace({ query: { ...route.query, [key]: value || undefined }, hash: '#list' });

const stages: Record<string, string> = { proposed: 'Proposed design', ongoing: 'Ongoing' };
const meta = (p: any) => [p.category, p.location || p.county].filter(Boolean).join(' · ') + (p.project_status === 'proposed' ? ' · Proposed design' : '');

const items = computed<any[]>(() => data.value?.items || []);
const featured = computed(() => (query.value.county || query.value.category ? [] : items.value.filter((p) => p.featured && p.image).slice(0, 3)));
const heroImage = computed(() => banner.value?.image || featured.value[0]?.image || items.value.find((p) => p.image)?.image || '/brand/hero-1280.webp');
const countyCount = computed(() => data.value?.countyTotals?.length || 0);
const chips = computed(() => [{ value: '', label: 'All locations' }, ...(data.value?.countyTotals || []).map((c: any) => ({ value: c.county, label: `${c.county} (${c.total})` }))]);
const figures = computed(() => [
  [items.value.length, query.value.county || query.value.category ? 'Projects shown' : 'Projects in our portfolio'],
  [countyCount.value, 'Counties with projects'],
  [data.value?.categoryTotals?.length || 0, 'Kinds of work'],
  [items.value.filter((p) => p.project_status !== 'proposed').length, 'Built or under way'],
]);

// One group per county, the counties with most projects first; projects without a county last.
const groups = computed(() => {
  const order = (data.value?.countyTotals || []).map((c: any) => c.county);
  const map = new Map<string, any[]>();
  for (const p of items.value) {
    const name = p.county ? `${p.county} County` : 'Other locations';
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(p);
  }
  const rank = (name: string) => { const i = order.indexOf(name.replace(/ County$/, '')); return i < 0 ? 999 : i; };
  return [...map].map(([name, list]) => ({ name, items: list })).sort((a, b) => rank(a.name) - rank(b.name));
});

const crumbs = [['Projects', '/projects']];
usePageSeo({ title: 'Construction Projects in Kenya | Pawil Ventures', description: 'Homes, offices, fit-outs, industrial works and waterproofing by Pawil Ventures in Kajiado, Nairobi, Kiambu and more. Browse by location.', crumbs });
</script>
