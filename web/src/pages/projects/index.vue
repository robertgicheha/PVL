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

    <!-- ═══════════════ FILTERS ═══════════════ -->
    <section id="list" class="scroll-mt-16 bg-background">
      <div class="mx-auto w-full max-w-6xl px-5 py-12 sm:px-6">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 class="st-title">{{ listTitle }}</h2>
            <p class="mt-2 text-xs text-muted-foreground" role="status">{{ listNote }}</p>
          </div>
          <label class="flex items-center gap-2 text-xs text-muted-foreground">Service
            <select class="rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground" :value="query.category" @change="filter('category', ($event.target as HTMLSelectElement).value)">
              <option value="">All services</option>
              <option v-for="c in data?.categoryTotals || []" :key="c.category" :value="c.category">{{ c.category }} ({{ c.total }})</option>
            </select>
          </label>
        </div>

        <div class="mt-6 flex flex-wrap gap-2" role="group" aria-label="Project collections">
          <button v-for="v in views" :key="v.value" type="button" class="rounded-full border px-4 py-2 text-xs font-semibold transition-colors"
            :aria-pressed="view === v.value" :class="view === v.value ? 'border-primary bg-primary text-white' : 'border-border bg-card text-foreground hover:border-primary'"
            @click="setView(v.value)">{{ v.label }}</button>
        </div>

        <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_auto] lg:items-end">
          <label class="flex flex-col gap-1 text-xs text-muted-foreground sm:col-span-2 lg:col-span-1">
            <span>Search</span>
            <span class="relative block">
              <Icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input v-model="search" type="search" placeholder="Name, service or place" class="w-full rounded-md border border-border bg-card py-2 pl-9 pr-3 text-sm text-foreground" />
            </span>
          </label>
          <label class="flex flex-col gap-1 text-xs text-muted-foreground">
            <span>Sort by</span>
            <select v-model="sort" class="rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground">
              <option value="featured">Featured first</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              <option value="popular">Most popular</option>
            </select>
          </label>
          <label class="flex flex-col gap-1 text-xs text-muted-foreground">
            <span>Year</span>
            <select v-model="year" class="rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground">
              <option value="">All years</option>
              <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1 text-xs text-muted-foreground">
            <span>Added</span>
            <select v-model="added" class="rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground">
              <option value="">Any time</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="365">Last year</option>
            </select>
          </label>
          <button v-if="hasFilters" type="button" class="rounded-md border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:border-primary lg:self-end" @click="clearFilters">Clear filters</button>
        </div>

        <nav aria-label="Filter by county" class="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <button v-for="c in chips" :key="c.value" type="button" class="shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors" :aria-pressed="query.county === c.value"
            :class="query.county === c.value ? 'border-primary bg-primary text-white' : 'border-border bg-card text-foreground hover:border-primary'" @click="filter('county', c.value)">{{ c.label }}</button>
        </nav>
      </div>
    </section>

    <!-- ═══════════════ CAROUSELS: recent, popular, featured, then each county ═══════════════ -->
    <section v-for="s in rows" :key="s.key" class="py-12 md:py-16" :class="s.blog ? 'bg-background' : 'bg-gradient-to-br from-gray-100 via-gray-50 to-gray-200'">
      <div class="mx-auto w-full max-w-6xl px-5 sm:px-6" :class="!s.blog && 'grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-center'">
        <header :class="s.blog && 'mb-8 text-center'">
          <h2 class="font-semibold leading-[1.1] tracking-tight text-[var(--st-deep)]" :class="s.blog ? 'text-3xl' : 'text-4xl'">{{ s.heading }}</h2>
          <p v-if="s.text" class="mt-3 text-sm text-muted-foreground">{{ s.text }}</p>
          <button v-if="s.view && !s.blog" type="button" class="st-btn !rounded-full mt-6" @click="openView(s.view)">{{ s.action }}</button>
        </header>

        <div class="min-w-0">
          <ul :ref="(el) => setTrack(s.key, el)" class="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] motion-safe:scroll-smooth" @scroll.passive="update(s.key)">
            <li v-for="p in s.items" :key="p.slug" class="shrink-0 snap-start"
              :class="s.blog ? 'w-[80%] sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-3rem)/4)]' : 'w-[75%] sm:w-[calc((100%-1rem)/2)] md:w-[calc((100%-2rem)/3)]'">
              <!-- White blog-style card -->
              <router-link v-if="s.blog" :to="`/${p.slug}`" class="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition hover:shadow-lg">
                <div class="aspect-[4/3] overflow-hidden bg-muted"><img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 270px, 80vw" :alt="p.image_alt || p.title" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
                <div class="p-5">
                  <p class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span class="rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">{{ p.category }}</span>
                    <time v-if="p.publish_at">{{ formatDate(p.publish_at) }}</time>
                  </p>
                  <h3 class="mt-2.5 text-sm font-semibold leading-snug text-foreground line-clamp-2">{{ p.title }}</h3>
                  <p class="mt-2 text-xs leading-relaxed text-muted-foreground line-clamp-2">{{ p.excerpt || p.location }}</p>
                </div>
              </router-link>
              <!-- Tall image card -->
              <router-link v-else :to="`/${p.slug}`" class="group relative block aspect-[2/3] overflow-hidden rounded-md bg-[var(--st-deep)] shadow-lg">
                <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 640px) 300px, 80vw" :alt="p.image_alt || p.title" loading="lazy" class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <span class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" aria-hidden="true"></span>
                <span v-if="stages[p.project_status]" class="absolute left-3 top-3 rounded-sm bg-[var(--st-deep)] px-2 py-1 text-[11px] font-semibold text-white">{{ stages[p.project_status] }}</span>
                <span class="absolute inset-x-0 bottom-0 p-4">
                  <span class="block text-lg font-semibold leading-tight text-white line-clamp-2">{{ p.title }}</span>
                  <span class="mt-1.5 flex items-center gap-1 text-xs text-blue-100"><Icon name="pin" class="size-3.5 text-brand" />{{ p.location || p.county }}</span>
                </span>
              </router-link>
            </li>
          </ul>

          <div class="mt-5 flex items-center gap-4" :class="s.blog ? 'justify-center' : 'justify-between'">
            <span v-if="!s.blog" class="text-xs tabular-nums text-muted-foreground">{{ pad(pos[s.key]?.page || 1) }} / {{ pad(pos[s.key]?.pages || 1) }}</span>
            <button v-else type="button" class="order-2 px-4 text-sm font-semibold text-primary" @click="openView(s.view!)">{{ s.action }}</button>
            <div :class="s.blog ? 'contents' : 'flex gap-2'">
              <button type="button" aria-label="Previous projects" class="order-1 grid size-10 place-items-center rounded-full border border-[var(--st-deep)]/30 text-[var(--st-deep)] hover:border-primary disabled:opacity-30" :disabled="(pos[s.key]?.page || 1) <= 1" @click="move(s.key, -1)">‹</button>
              <button type="button" aria-label="Next projects" class="order-3 grid size-10 place-items-center rounded-full border border-[var(--st-deep)]/30 text-[var(--st-deep)] hover:border-primary disabled:opacity-30" :disabled="(pos[s.key]?.page || 1) >= (pos[s.key]?.pages || 1)" @click="move(s.key, 1)">›</button>
            </div>
          </div>
        </div>
      </div>
    </section>

  <!-- ═══════════════ ALL PROJECTS: category sidebar + card grid ═══════════════ -->
    <section id="all" class="relative isolate scroll-mt-16 overflow-hidden bg-[#05A7E8] py-12 md:py-16">
      <!-- Blurred background shapes -->
      <span class="absolute -left-40 -top-20 -z-10 size-[36rem] rounded-full bg-[#0477A6]/70 blur-3xl" aria-hidden="true"></span>
      <span class="absolute -right-40 -top-56 -z-10 size-[42rem] rounded-full bg-white/15 blur-2xl" aria-hidden="true"></span>
      <span class="absolute -bottom-72 left-1/4 -z-10 size-[48rem] rounded-full bg-[#0477A6]/40 blur-3xl" aria-hidden="true"></span>

      <div class="mx-auto grid w-full max-w-6xl gap-8 px-5 text-white sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside class="min-w-0 lg:pt-14">
          <h3 class="mb-4 text-xs font-semibold uppercase tracking-wider">Categories</h3>
          <ul class="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-col lg:gap-1">
            <li v-for="c in [{ category: '' }, ...(data?.categoryTotals || [])]" :key="c.category" class="shrink-0">
              <button type="button" class="rounded-md px-3 py-1.5 text-left text-sm font-semibold hover:bg-white/20 lg:w-full"
                :class="query.category === c.category && 'bg-white !text-[#0477A6] shadow'" :aria-pressed="query.category === c.category"
                @click="$router.replace({ query: { ...$route.query, category: c.category || undefined }, hash: '#all' })">{{ c.category || 'All' }}</button>
            </li>
          </ul>
          <router-link to="/get-a-quote" class="mt-6 block rounded-lg border border-white/50 p-4 hover:bg-white/15 max-lg:hidden">
            <span class="block text-lg font-semibold">Get a quote</span>
            <span class="mt-1 block text-xs leading-relaxed">Tell us what you want to build, repair or protect.</span>
          </router-link>
        </aside>

        <div class="min-w-0">
          <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-xl font-light uppercase tracking-[0.4em]">{{ grouped ? 'All projects' : listTitle }}</h2>
            <nav aria-label="You are viewing" class="text-[11px] font-semibold uppercase tracking-[0.18em]">
              <router-link to="/">Home</router-link> &gt; <span>Projects</span> &gt; <span class="opacity-70">{{ query.category || 'All' }}</span>
            </nav>
            <div class="flex gap-3 text-sm font-medium text-[#0477A6]">
              <select v-model="sort" aria-label="Sort by" class="rounded-md bg-white px-2 py-1.5"
                @change="$nextTick(() => ($event.target as HTMLElement).closest('section')?.scrollIntoView())">
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="name-asc">Name A–Z</option>
                <option value="popular">Popular</option>
              </select>
              <select v-model="year" aria-label="Year" class="rounded-md bg-white px-2 py-1.5"
                @change="$nextTick(() => ($event.target as HTMLElement).closest('section')?.scrollIntoView())">
                <option value="">All years</option>
                <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
              </select>
            </div>
          </div>

          <!-- limit - 2 keeps full rows of three: 12, 18, 24… -->
          <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="p in shown.slice(0, limit - 2)" :key="p.slug">
              <router-link :to="`/${p.slug}`" class="group flex h-full flex-col overflow-hidden bg-white shadow-md transition hover:-translate-y-1 hover:shadow-xl">
                <div class="relative aspect-[8/5] overflow-hidden bg-muted">
                  <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw" :alt="p.image_alt || p.title" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <span v-if="stages[p.project_status]" class="absolute left-3 top-3 rounded-sm bg-[var(--st-deep)] px-2 py-1 text-[11px] font-semibold text-white">{{ stages[p.project_status] }}</span>
                </div>
                <div class="flex grow flex-col p-4">
                  <h3 class="text-sm font-semibold leading-snug text-foreground line-clamp-2">{{ p.title }}</h3>
                  <p class="mt-2 text-xs leading-relaxed text-muted-foreground line-clamp-2">{{ p.excerpt || p.location }}</p>
                  <div class="mt-auto flex items-end justify-between gap-2 pt-4">
                    <span class="text-[11px] font-bold uppercase text-foreground">{{ p.category }}</span>
                    <span v-if="p.county" class="shrink-0 rounded-sm border border-border px-2 py-1 text-[11px] text-muted-foreground">{{ p.county }}</span>
                  </div>
                </div>
              </router-link>
            </li>
          </ul>
          <div v-if="shown.length > limit - 2" class="mt-8 text-center"><button type="button" class="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0477A6] shadow" @click="limit += 6">Show more projects</button></div>
          <p v-if="data && !shown.length" class="bg-white p-8 text-center text-foreground">No projects match those filters. <button type="button" class="font-semibold underline" @click="clearFilters">Clear filters</button></p>
        </div>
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
// PROJECTS, grouped by county, with county and service filters.
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, reactive, ref, watch } from 'vue';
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

// Collections and filters work on the projects already loaded, so typing stays instant.
const views = [
  { value: 'all', label: 'All projects' },
  { value: 'recent', label: 'Recently Added' },
  { value: 'featured', label: 'Featured Projects' },
  { value: 'popular', label: 'Most Popular Projects' },
];
const view = ref('all');
const search = ref('');
const sort = ref('featured');
const year = ref('');
const added = ref('');
const years = computed(() => [...new Set(items.value.map((p) => p.year).filter(Boolean))]
  .sort((a, b) => String(b).localeCompare(String(a), undefined, { numeric: true })));
const setView = (value: string) => {
  view.value = value;
  sort.value = value === 'recent' ? 'newest' : value === 'popular' ? 'popular' : 'featured';
};
// "See all" buttons sit below the filters, so scroll back up to the results.
const openView = (value: string) => {
  setView(value);
  document.getElementById('list')?.scrollIntoView({ behavior: 'smooth' });
};
const hasFilters = computed(() => Boolean(view.value !== 'all' || search.value || year.value || added.value || sort.value !== 'featured'
  || query.value.category || query.value.county));
const clearFilters = () => {
  view.value = 'all';
  search.value = '';
  sort.value = 'featured';
  year.value = '';
  added.value = '';
  if (query.value.category || query.value.county) router.replace({ path: '/projects', hash: '#list' });
};

const time = (p: any) => new Date(p.publish_at || 0).getTime();
const byDate = (a: any, b: any) => time(b) - time(a);
const byViews = (a: any, b: any) => (Number(b.views) || 0) - (Number(a.views) || 0) || byDate(a, b);
const byName = (a: any, b: any) => String(a.title || '').localeCompare(String(b.title || ''));

const shown = computed(() => {
  const needle = search.value.trim().toLowerCase();
  const cutoff = added.value ? Date.now() - Number(added.value) * 86400000 : 0;
  const list = items.value.filter((p) => {
    if (view.value === 'featured' && !p.featured) return false;
    if (year.value && String(p.year || '') !== year.value) return false;
    if (cutoff && !(time(p) >= cutoff)) return false;
    if (!needle) return true;
    return [p.title, p.category, p.county, p.location, p.client_public, p.excerpt, p.year]
      .filter(Boolean).join(' ').toLowerCase().includes(needle);
  });
  if (sort.value === 'newest') list.sort(byDate);
  else if (sort.value === 'oldest') list.sort((a, b) => byDate(b, a));
  else if (sort.value === 'name-asc') list.sort(byName);
  else if (sort.value === 'name-desc') list.sort((a, b) => byName(b, a));
  else if (sort.value === 'popular') list.sort(byViews);
  return list;
});
const grouped = computed(() => view.value === 'all' && sort.value === 'featured' && !search.value && !year.value && !added.value);
const listTitle = computed(() => grouped.value ? 'Browse projects'
  : ({ recent: 'Recently added', featured: 'Featured projects', popular: 'Most popular projects' }[view.value] || (search.value ? 'Search results' : 'All projects')));
const listNote = computed(() => `${shown.value.length} project${shown.value.length === 1 ? '' : 's'}${search.value ? ` matching “${search.value}”` : ''}`);

const featured = computed(() => (query.value.county || query.value.category ? [] : items.value.filter((p) => p.featured && p.image).slice(0, 3)));
const heroImage = computed(() => banner.value?.image || featured.value[0]?.image || items.value.find((p) => p.image)?.image || '/brand/hero-1280.webp');
const countyCount = computed(() => data.value?.countyTotals?.length || 0);
const chips = computed(() => [{ value: '', label: 'All locations' }, ...(data.value?.countyTotals || []).map((c: any) => ({ value: c.county, label: `${c.county} (${c.total})` }))]);
const figures = computed(() => [
  [shown.value.length, query.value.county || query.value.category || view.value === 'featured' || search.value || year.value || added.value ? 'Projects shown' : 'Projects in our portfolio'],
  [countyCount.value, 'Counties with projects'],
  [data.value?.categoryTotals?.length || 0, 'Kinds of work'],
  [items.value.filter((p) => p.project_status !== 'proposed').length, 'Built or under way'],
]);

const groups = computed(() => {
  const order = (data.value?.countyTotals || []).map((c: any) => c.county);
  const map = new Map<string, any[]>();
  for (const p of shown.value) {
    const name = p.county ? `${p.county} County` : 'Other locations';
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(p);
  }
  const rank = (name: string) => { const i = order.indexOf(name.replace(/ County$/, '')); return i < 0 ? 999 : i; };
  return [...map].map(([name, list]) => ({ name, items: list })).sort((a, b) => rank(a.name) - rank(b.name));
});

// Carousel rows. Hidden while a collection, search, sort or date filter is active.
type Row = { key: string; heading: string; items: any[]; text?: string; action?: string; view?: string; blog?: boolean };
const rows = computed<Row[]>(() => {
  if (!grouped.value) return [];
  const list: Row[] = [
    { key: 'recent', heading: 'Recently added', text: 'Our latest projects.', action: 'See all recent', view: 'recent', items: [...items.value].sort(byDate).slice(0, 8) },
    { key: 'popular', heading: 'Most popular projects', action: 'View all popular', view: 'popular', blog: true, items: [...items.value].sort(byViews).slice(0, 8) },
    { key: 'featured', heading: 'Featured projects', text: 'Selected work from our portfolio.', action: 'See all featured', view: 'featured', items: items.value.filter((p) => p.featured).slice(0, 8) },
    ...groups.value.map((g) => ({ key: g.name, heading: g.name, text: `${g.items.length} project${g.items.length === 1 ? '' : 's'}`, items: g.items })),
  ];
  return list.filter((r) => r.items.length);
});

// Carousel arrows and counter
const tracks: Record<string, HTMLElement> = {};
const pos = reactive<Record<string, { page: number; pages: number }>>({});
const setTrack = (key: string, el: any) => { if (el) tracks[key] = el; else delete tracks[key]; };
const step = (el: HTMLElement) => ((el.firstElementChild as HTMLElement | null)?.offsetWidth || 0) + 16;
const update = (key: string) => {
  const el = tracks[key];
  if (!el) return;
  const pages = Math.max(1, Math.round((el.scrollWidth - el.clientWidth) / step(el)) + 1);
  const page = Math.min(pages, Math.round(el.scrollLeft / step(el)) + 1);
  if (pos[key]?.page !== page || pos[key]?.pages !== pages) pos[key] = { page, pages };
};
const updateAll = () => Object.keys(tracks).forEach(update);
const move = (key: string, direction: number) => tracks[key]?.scrollBy({ left: direction * step(tracks[key]) });
onMounted(() => { nextTick(updateAll); window.addEventListener('resize', updateAll); });
onUpdated(updateAll);
onBeforeUnmount(() => window.removeEventListener('resize', updateAll));

const pad = (n: number) => String(n).padStart(2, '0');
const formatDate = (value: string) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Africa/Nairobi' });

// All-projects grid: seven-tile rhythm of 4+2, 2+2+2, 2+4 columns.
const limit = ref(14);
watch(shown, () => { limit.value = 14; });
const pattern: [string, number][] = [['wide', 4], ['solid', 2], ['photo', 2], ['light', 2], ['dark', 2], ['night', 2], ['accent', 4]];
const spans: Record<number, string> = { 2: 'md:col-span-2', 3: 'md:col-span-3', 4: 'md:col-span-4', 6: 'md:col-span-6' };
const skin: Record<string, string> = {
  wide: 'bg-gray-100 text-[var(--st-deep)]', light: 'bg-gray-100 text-[var(--st-deep)]',
  solid: 'bg-primary text-white', accent: 'bg-brand text-white',
  dark: 'bg-[var(--st-deep)] text-white', photo: 'bg-[var(--st-deep)] text-white', night: 'bg-[var(--st-deep)] text-white',
};
const isPhoto = (s: string) => s === 'photo' || s === 'night';
const isSide = (s: string) => s === 'wide' || s === 'accent';
const tiles = computed(() => {
  const list = shown.value.slice(0, limit.value).map((p, i) => ({ p, style: pattern[i % 7][0], width: pattern[i % 7][1] }));
  // Stretch an unfinished last row so the grid never ends with a hole.
  const used = list.reduce((sum, t) => (sum + t.width) % 6, 0);
  if (used) {
    let filled = 0, start = list.length;
    while (filled < used) filled += list[--start].width;
    const last = list.slice(start);
    last.forEach((t) => { t.width = 6 / last.length; });
  }
  return list.map((t) => ({ ...t, span: spans[t.width] }));
});

usePageSeo({ title: 'Construction Projects in Kenya | Pawil Ventures', description: 'Homes, offices, fit-outs, industrial works and waterproofing by Pawil Ventures in Kajiado, Nairobi, Kiambu and more. Browse by location.', crumbs: [['Projects', '/projects']] });
</script>