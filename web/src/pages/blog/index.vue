<template>
  <div>
    <!-- ═══════════════ FEATURED ARTICLES (slider) ═══════════════ -->
    <section class="st-hero relative isolate overflow-hidden" aria-roledescription="carousel" aria-label="Featured articles" @mouseenter="paused = true" @mouseleave="paused = false">
      <template v-for="(p, i) in featured" :key="p.slug">
        <img :src="p.image" :srcset="imageSet(p.image)" sizes="100vw" alt="" width="1280" height="720" :fetchpriority="i === 0 ? 'high' : 'low'" :loading="i === 0 ? 'eager' : 'lazy'" class="absolute inset-0 -z-20 h-full w-full object-cover transition-opacity duration-1000" :class="i === slide ? 'opacity-100' : 'opacity-0'" />
      </template>
      <img v-if="!featured.length && banner?.image" :src="banner.image" :srcset="imageSet(banner.image)" sizes="100vw" :alt="banner.alt || ''" width="1280" height="720" class="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
      <div class="mx-auto flex min-h-[26rem] w-full max-w-6xl flex-col justify-center px-6 py-14 lg:min-h-[30rem]">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-blue-100">
          <ol class="flex flex-wrap gap-2">
            <li><router-link to="/" class="hover:underline underline-offset-2">Home</router-link> /</li>
            <li><span aria-current="page" class="font-semibold text-white">Blog</span></li>
          </ol>
        </nav>
        <h1 class="sr-only">Construction guides and updates</h1>
        <div v-if="current" :key="current.slug" class="fade-in max-w-2xl">
          <span class="inline-flex bg-[var(--btn-bg)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-white">{{ current.category || 'Featured' }}</span>
          <p class="mt-5 text-3xl font-semibold leading-[1.15] tracking-tight text-white md:text-[2.6rem]">{{ current.title }}</p>
          <p class="mt-4 max-w-xl text-sm leading-relaxed text-blue-50 md:text-base line-clamp-3">{{ current.excerpt }}</p>
          <div class="mt-7 flex flex-wrap items-center gap-5">
            <router-link :to="`/blog/${current.slug}`" class="st-btn">Read more<span class="sr-only">: {{ current.title }}</span> <Icon name="arrow" class="size-4" /></router-link>
            <span class="inline-flex items-center gap-2 text-sm text-blue-100"><Icon name="calendar" class="size-4" />{{ formatDate(current.publish_at) }}</span>
          </div>
        </div>
        <div v-else class="max-w-2xl">
          <p class="text-3xl font-semibold text-white md:text-[2.6rem]">Construction guides and updates</p>
          <p class="mt-4 text-blue-50">Practical advice on building, renovating and waterproofing in Kenya.</p>
        </div>
        <div v-if="featured.length > 1" class="mt-10 flex items-center gap-3">
          <button type="button" class="grid size-10 place-items-center border border-white/40 text-white hover:bg-white/15" aria-label="Previous article" @click="go(slide - 1)"><Icon name="left" class="size-4" /></button>
          <button v-for="(p, i) in featured" :key="p.slug" type="button" class="dot" :class="{ on: i === slide }" :aria-label="`Show article ${i + 1}`" :aria-current="i === slide" @click="go(i)" />
          <button type="button" class="grid size-10 place-items-center border border-white/40 text-white hover:bg-white/15" aria-label="Next article" @click="go(slide + 1)"><Icon name="right" class="size-4" /></button>
        </div>
      </div>
    </section>

    <!-- ═══════════════ LATEST POSTS + SIDEBAR ═══════════════ -->
    <section v-if="extras" class="py-16 md:py-20 bg-card">
      <div class="mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Just published</p>
              <h2 class="st-title mt-2 text-2xl font-semibold text-foreground md:text-3xl">Latest blog posts</h2>
            </div>
            <a href="#articles" class="text-sm font-semibold text-primary hover:underline underline-offset-4">View all articles</a>
          </div>
          <div class="mt-8 grid gap-6 sm:grid-cols-2">
            <div v-for="p in latest" :key="p.slug" class="group relative border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
              <router-link :to="`/blog/${p.slug}`" class="block after:absolute after:inset-0">
                <div class="relative aspect-[16/10] overflow-hidden bg-muted">
                  <img v-if="p.image" :src="small(p.image)" alt="" width="640" height="400" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <span class="absolute left-4 top-4 bg-[var(--btn-bg)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">{{ p.category }}</span>
                </div>
                <div class="p-5">
                  <p class="text-xs text-muted-foreground">{{ formatDate(p.publish_at) }}</p>
                  <h3 class="mt-2 text-base font-semibold leading-snug text-foreground group-hover:text-primary line-clamp-2">{{ p.title }}</h3>
                  <p class="mt-2 text-sm leading-relaxed text-muted-foreground line-clamp-2">{{ p.excerpt }}</p>
                </div>
              </router-link>
              <PostShare :post="p" />
            </div>
          </div>
        </div>
        <aside class="space-y-8">
          <form role="search" class="flex border-2 border-[var(--st-navy)] bg-card" @submit.prevent="search">
            <label class="sr-only" for="blog-search">Search articles</label>
            <input id="blog-search" v-model="q" type="search" placeholder="Search articles…" class="min-w-0 grow bg-transparent px-4 py-3 text-sm text-foreground outline-none" />
            <button type="submit" class="grid w-12 place-items-center text-foreground hover:text-primary" aria-label="Search"><Icon name="search" class="size-4" /></button>
          </form>
          <section class="st-light p-6">
            <h2 class="text-lg font-semibold text-foreground">Popular posts</h2>
            <ul class="mt-5 space-y-4">
              <li v-for="p in popular" :key="p.slug">
                <router-link :to="`/blog/${p.slug}`" class="group flex gap-3.5">
                  <img v-if="p.image" :src="small(p.image)" alt="" width="72" height="72" loading="lazy" class="size-[4.5rem] shrink-0 object-cover" />
                  <span>
                    <span class="block text-sm font-medium leading-snug text-foreground group-hover:text-primary line-clamp-2">{{ p.title }}</span>
                    <span class="mt-1 block text-xs text-muted-foreground">{{ formatDate(p.publish_at) }}</span>
                  </span>
                </router-link>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </section>

    <!-- ═══════════════ CATEGORIES · TRENDING · ABOUT ═══════════════ -->
    <section v-if="extras" class="st-light py-16 md:py-20">
      <div class="mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[1.25fr_1fr_0.9fr]">
        <div>
          <h2 class="text-xl font-semibold text-foreground">Featured categories</h2>
          <ul class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <li v-for="c in extras.categories" :key="c.name">
              <router-link :to="{ path: '/blog', query: { category: c.name }, hash: '#articles' }" class="group flex h-full flex-col items-center gap-2 bg-card p-5 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                <span class="grid size-11 place-items-center rounded-full bg-[var(--brand-blue,#05a7e8)]/10 text-brand transition-colors group-hover:bg-[var(--btn-bg)] group-hover:text-white"><Icon :name="catIcon(c.name)" class="size-5" /></span>
                <span class="text-sm font-semibold leading-snug text-foreground">{{ c.name }}</span>
                <span class="text-xs text-muted-foreground">{{ c.posts }} {{ c.posts === 1 ? 'article' : 'articles' }}</span>
              </router-link>
            </li>
          </ul>
        </div>
        <div>
          <h2 class="text-xl font-semibold text-foreground">Trending articles</h2>
          <ol class="mt-6 divide-y divide-black/10 bg-card px-5 shadow-sm">
            <li v-for="(p, i) in trending" :key="p.slug">
              <router-link :to="`/blog/${p.slug}`" class="group flex gap-4 py-4">
                <span class="w-7 shrink-0 text-2xl font-light leading-none text-brand">{{ String(i + 1).padStart(2, '0') }}</span>
                <span>
                  <span class="block text-sm font-medium leading-snug text-foreground group-hover:text-primary line-clamp-2">{{ p.title }}</span>
                  <span class="mt-1 block text-xs text-muted-foreground">{{ p.category }}</span>
                </span>
              </router-link>
            </li>
          </ol>
        </div>
        <div class="st-navy p-7 text-white">
          <BrandMark />
          <h2 class="mt-5 text-lg font-semibold">About Pawil Ventures</h2>
          <p class="mt-2 text-sm leading-relaxed text-blue-100">{{ site.branding?.footerText || 'Builders, renovators and waterproofing specialists in Kenya.' }} These guides come from the work we do on our sites every day.</p>
          <ul v-if="socials.length" class="mt-5 flex flex-wrap gap-2" aria-label="Social media">
            <li v-for="[name, url] in socials" :key="name"><a :href="url" target="_blank" rel="noopener" class="inline-flex border border-white/30 px-3 py-1.5 text-xs font-semibold hover:bg-white hover:text-[var(--st-navy)]">{{ name }}</a></li>
          </ul>
          <router-link to="/about" class="st-btn mt-6 w-full">About us</router-link>
        </div>
      </div>
    </section>

    <!-- ═══════════════ NEWSLETTER · READERS · PHOTOS ═══════════════ -->
    <section v-if="extras" class="bg-card py-16 md:py-20">
      <div class="mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[1fr_1.3fr_0.9fr]">
        <div class="st-navy p-7 text-white">
          <Icon name="mail" class="size-7 text-brand" />
          <h2 class="mt-4 text-xl font-semibold">Get new guides by email</h2>
          <p class="mt-2 text-sm leading-relaxed text-blue-100">Building costs, permits and maintenance tips. One short email when we publish. No spam.</p>
          <NewsletterForm class="newsletter-dark" />
        </div>
        <div v-if="extras.testimonials.length">
          <h2 class="text-xl font-semibold text-foreground">What our clients say</h2>
          <figure v-if="quote" :key="quote.name" class="fade-in st-light mt-6 p-7">
            <Icon name="quote" class="size-7 text-brand" />
            <blockquote class="mt-3 text-sm leading-relaxed text-foreground line-clamp-6">{{ quote.quote }}</blockquote>
            <figcaption class="mt-5 flex items-center gap-3">
              <span class="grid size-10 place-items-center rounded-full bg-[var(--st-navy)] text-sm font-semibold uppercase text-white">{{ quote.name.slice(0, 1) }}</span>
              <span><span class="block text-sm font-semibold capitalize text-foreground">{{ quote.name }}</span><span class="block text-xs text-muted-foreground">{{ quote.source }}</span></span>
            </figcaption>
          </figure>
          <div v-if="extras.testimonials.length > 1" class="mt-4 flex gap-2">
            <button v-for="(t, i) in extras.testimonials" :key="i" type="button" class="box-content h-1.5 w-6 bg-clip-content py-[9px] transition-colors" :class="i === quoteAt ? 'bg-[var(--brand-blue,#05a7e8)]' : 'bg-black/15'" :aria-label="`Show review ${i + 1}`" @click="quoteAt = i" />
          </div>
        </div>
        <div v-if="extras.photos.length">
          <h2 class="text-xl font-semibold text-foreground">From our sites</h2>
          <ul class="keep-cols mt-6 grid grid-cols-3 gap-1.5">
            <li v-for="p in extras.photos" :key="p.slug">
              <router-link :to="`/${p.slug}`" class="group block aspect-square overflow-hidden bg-muted" :title="p.title">
                <img :src="small(p.image)" :alt="p.image_alt || p.title" width="200" height="200" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-110" />
              </router-link>
            </li>
          </ul>
          <router-link to="/projects" class="mt-4 inline-block text-sm font-semibold text-primary hover:underline underline-offset-4">See our projects</router-link>
        </div>
      </div>
    </section>

    <!-- ═══════════════ ALL ARTICLES ═══════════════ -->
    <section id="articles" class="scroll-mt-24 py-16 md:py-24 st-light">
      <div class="container mx-auto px-6 max-w-6xl">
        <h2 class="st-title mb-6 text-2xl font-semibold text-foreground md:text-3xl">{{ route.query.q ? `Results for “${route.query.q}”` : 'All articles' }}</h2>
        <nav aria-label="Categories" class="flex flex-wrap gap-2.5 mb-10">
          <router-link :to="{ path: '/blog', hash: '#articles' }" class="rounded-md border px-4 py-2 text-xs font-semibold" :class="!route.query.category && !route.query.q ? 'bg-primary border-primary text-white' : 'bg-card border-border text-foreground'">All</router-link>
          <router-link v-for="c in data?.categories" :key="c" :to="{ path: '/blog', query: { category: c }, hash: '#articles' }" class="rounded-md border px-4 py-2 text-xs font-semibold" :class="route.query.category === c ? 'bg-primary border-primary text-white' : 'bg-card border-border text-foreground'">{{ c }}</router-link>
        </nav>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="p in items" :key="p.slug" class="group relative rounded-2xl bg-card border border-border shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <router-link :to="`/blog/${p.slug}`" class="block after:absolute after:inset-0">
              <div class="aspect-[4/3] bg-muted overflow-hidden">
                <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" :alt="''" width="640" height="480" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div class="p-5">
                  <p class="text-xs font-semibold text-primary mb-2">{{ p.category }} · {{ formatDate(p.publish_at) }}</p>
                  <h3 class="text-base font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">{{ p.title }}</h3>
                  <p class="text-muted-foreground text-sm leading-relaxed line-clamp-3">{{ p.excerpt }}</p>
              </div>
            </router-link>
            <PostShare :post="p" />
          </div>
        </div>
        <p v-if="data && !data.items.length" class="rounded-2xl bg-card border border-border shadow-sm p-8 text-center text-foreground">No articles found.</p>
        <!-- Phones and tablets: more articles load while scrolling. Computers: page buttons. -->
        <div ref="sentinel" class="h-px lg:hidden" aria-hidden="true" />
        <p v-if="loading" class="mt-8 text-center text-sm text-muted-foreground lg:hidden" role="status"><span class="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-primary border-t-transparent align-[-2px]" />Loading more articles…</p>
        <p v-else-if="data?.pages > 1 && lastPage >= data.pages" class="mt-8 text-center text-sm text-muted-foreground lg:hidden">You have reached the oldest article.</p>
        <nav v-if="data?.pages > 1" aria-label="Pagination" class="mt-10 flex items-center justify-center gap-4 max-lg:hidden">
          <router-link v-if="data.page > 1" :to="pageLink(data.page - 1)" class="inline-flex items-center justify-center gap-2 px-7 py-3 border border-primary text-primary text-sm font-semibold rounded-md hover:bg-primary hover:text-white transition-all" rel="prev">Newer</router-link>
          <span class="text-sm text-foreground">Page {{ data.page }} of {{ data.pages }}</span>
          <router-link v-if="data.page < data.pages" :to="pageLink(data.page + 1)" class="inline-flex items-center justify-center gap-2 px-7 py-3 border border-primary text-primary text-sm font-semibold rounded-md hover:bg-primary hover:text-white transition-all" rel="next">Older</router-link>
        </nav>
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
// BLOG HOME: featured slider, latest posts with a sidebar, categories, trending, newsletter, reviews, project photos,
// then every article with categories, search and pages.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useApi, useSite, whatsappLink, imageSet, formatDate } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';
import PostShare from '../../components/PostShare.vue';

const { data: site } = await useSite();
const route = useRoute();
const router = useRouter();
const banner = computed(() => site.value.banners?.[route.path] || null);
const query = computed(() => ({ category: route.query.category, tag: route.query.tag, q: route.query.q, page: route.query.page }));
const [{ data }, { data: extras }] = await Promise.all([
  useApi('/api/public/posts', { query }),
  useApi('/api/public/blog-extras'),
]);
const crumbs = [['Blog', '/blog']];
usePageSeo({
  title: 'Construction Blog Kenya: Costs & Guides | Pawil', description: 'Guides on building costs, waterproofing, renovation, interiors and permits in Kenya from Pawil Ventures.', crumbs,
  canonical: '/blog',
});
const pageLink = (page: number) => ({ query: { ...route.query, page: page > 1 ? page : undefined }, hash: '#articles' });
const small = (src: string) => (src?.endsWith('-1280.webp') ? src.replace('-1280.webp', '-640.webp') : src);

// ── Featured slider: the three newest articles with a picture ──
const newest = computed<any[]>(() => extras.value?.newest || []);
const featured = computed(() => newest.value.filter((p) => p.image).slice(0, 3));
const slide = ref(0);
const paused = ref(false);
const current = computed(() => featured.value[slide.value]);
const go = (i: number) => { const n = featured.value.length; if (n) slide.value = (i + n) % n; };
const featuredSlugs = computed(() => new Set(featured.value.map((p) => p.slug)));
const latest = computed(() => newest.value.filter((p) => !featuredSlugs.value.has(p.slug)).slice(0, 4));
const popular = computed<any[]>(() => (extras.value?.popular || []).slice(0, 4));
const trending = computed<any[]>(() => (extras.value?.popular || []).slice(4, 9).concat(newest.value).filter((p, i, all) => all.findIndex((x) => x.slug === p.slug) === i).slice(0, 5));
const socials = computed(() => Object.entries(site.value.socials || {}).filter(([, url]) => url) as [string, string][]);

// ── Reviews ──
const quoteAt = ref(0);
const quote = computed(() => extras.value?.testimonials?.[quoteAt.value]);

const icons: [RegExp, string][] = [[/cost|budget|price/i, 'calculator'], [/interior|design/i, 'pencil'], [/renovat|maint|home/i, 'home'], [/water|roof|protect/i, 'shield'], [/permit|complian|law/i, 'file'], [/construct|build/i, 'building']];
const catIcon = (name: string) => icons.find(([re]) => re.test(name))?.[1] || 'file';

const q = ref(String(route.query.q || ''));
const search = () => router.push({ path: '/blog', query: q.value.trim() ? { q: q.value.trim() } : {}, hash: '#articles' });

let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  timer = setInterval(() => {
    if (paused.value || document.hidden || !userActive.value) return;
    go(slide.value + 1);
    const n = extras.value?.testimonials?.length || 0;
    if (n) quoteAt.value = (quoteAt.value + 1) % n;
  }, 7000);
});
onBeforeUnmount(() => clearInterval(timer));

// ── Endless list on phones and tablets ──
const extra = ref<any[]>([]);
const lastPage = ref(1);
const loading = ref(false);
const sentinel = ref<HTMLElement | null>(null);
const items = computed(() => [...(data.value?.items || []), ...extra.value]);
watch(data, () => { extra.value = []; lastPage.value = data.value?.page || 1; }, { immediate: true });
async function loadMore() {
  if (loading.value || !data.value || lastPage.value >= data.value.pages) return;
  loading.value = true;
  try {
    const next = await $fetch('/api/public/posts', { query: { ...query.value, page: lastPage.value + 1 } });
    extra.value.push(...next.items);
    lastPage.value = next.page;
  } catch { lastPage.value = data.value.pages; }
  loading.value = false;
}
let watcher: IntersectionObserver | null = null;
onMounted(() => {
  if (!matchMedia('(max-width: 1023.98px)').matches || !('IntersectionObserver' in window) || !sentinel.value) return;
  watcher = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) loadMore(); }, { rootMargin: '600px 0px' });
  watcher.observe(sentinel.value);
});
onBeforeUnmount(() => watcher?.disconnect());
</script>

<style scoped>
/* A small visible dot inside a 24px tap target. */
.dot { box-sizing: content-box; width: 0.6rem; height: 0.6rem; padding: 7px; background-clip: content-box; border-radius: 9999px; background-color: rgb(255 255 255 / 0.45); transition: all 0.3s; }
.dot.on { width: 1.8rem; background-color: var(--brand-blue, #05a7e8); }
.fade-in { animation: fade 0.7s ease both; }
@keyframes fade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.newsletter-dark :deep(.input) { background: #fff; color: #222; }
</style>
