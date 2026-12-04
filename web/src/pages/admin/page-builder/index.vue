<script setup>
const { data: pages, error, load } = useAdminData('/api/admin/page-builder', []);
const title = ref('');
const busy = ref(false);
const creating = ref(false);

// Some pages have their own address; every other page lives under /p/.
const own = { about: '/about', 'why-choose-us': '/why-choose-us', industries: '/industries', testimonials: '/testimonials', 'privacy-policy': '/privacy', 'terms-and-conditions': '/terms' };
const address = (slug) => own[slug] || `/p/${slug}`;

// Pages whose layout is written in code. Their words and pictures are still edited in the dashboard.
const builtIn = [
  ['Home', '/', 'home', '/admin/home-page', 'Sections and headings'], ['Services', '/services', 'building', '/admin/content/services', 'Service pages'],
  ['Projects', '/projects', 'image', '/admin/content/projects', 'Projects and case studies'], ['Blog', '/blog', 'pencil', '/admin/content/posts', 'Articles'],
  ['Locations', '/locations', 'pin', '/admin/content/locations', 'Service areas'], ['FAQs', '/faq', 'message', '/admin/content/faqs', 'Questions and answers'],
  ['Team', '/team', 'users', '/admin/content/team', 'People'], ['Contact', '/contact', 'mail', '/admin/settings', 'Address and phone'],
  ['Get a quote', '/get-a-quote', 'inbox', '/admin/banners', 'Banner photo'], ['Book a visit', '/book-a-visit', 'calendar', '/admin/banners', 'Banner photo'],
  ['Cost estimator', '/cost-estimator', 'calculator', '/admin/settings', 'Rates'], ['Sitemap', '/sitemap', 'map', '/admin/banners', 'Banner photo'],
  ['About us', '/about', 'file', '/admin/content/pages', 'Page words'], ['Why choose us', '/why-choose-us', 'check', '/admin/content/pages', 'Page words'],
  ['Industries', '/industries', 'building', '/admin/content/industries', 'Industries'], ['Testimonials', '/testimonials', 'message', '/admin/content/testimonials', 'Reviews'],
  ['Company profile', '/company-profile', 'download', '/admin/settings', 'The PDF'], ['Privacy policy', '/privacy', 'shield', '/admin/content/pages', 'Page words'], ['Terms of use', '/terms', 'file', '/admin/content/pages', 'Page words'],
];

// ── Search and filters ──
const search = ref('');
const filter = ref('all');
const filters = computed(() => [
  ['all', 'All pages', 'grid', pages.value.length],
  ['published', 'Published', 'check', pages.value.filter((p) => p.status === 'published').length],
  ['draft', 'Drafts', 'pencil', pages.value.filter((p) => p.status === 'draft').length],
  ['designed', 'Designed', 'star', pages.value.filter((p) => p.designed).length],
]);
const shown = computed(() => pages.value.filter((p) => (filter.value === 'all' || (filter.value === 'designed' ? p.designed : p.status === filter.value))
  && `${p.title} ${p.slug}`.toLowerCase().includes(search.value.trim().toLowerCase())));

async function run(work) {
  busy.value = true;
  error.value = '';
  try { await work(); } catch (e) { error.value = errorText(e); }
  busy.value = false;
}
const create = () => run(async () => {
  const { id } = await adminFetch('/api/admin/page-builder', { method: 'POST', body: { title: title.value } });
  await navigateTo(`/admin/page-builder/${id}`);
});
const change = (page, body, question) => {
  if (question && !window.confirm(question)) return;
  run(async () => { await adminFetch(`/api/admin/page-builder/${page.id}`, { method: 'PUT', body }); await load(); });
};
const date = (value) => new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
const { density } = useDensity();
// Designs made from live pages, and a box to open any other address (one service, one article).
const designs = useAdminData('/api/admin/page-builder/designs', []);
const designOf = (path) => designs.data.value?.find((d) => d.path === path);
const other = ref('');
const openOther = () => { const p = other.value.trim().replace(location.origin, ''); if (p.startsWith('/')) navigateTo({ path: '/admin/page-builder/live', query: { path: p } }); else toast.error('Enter an address that starts with /, such as /services/waterproofing'); };
// About, Privacy and the like have their own address, so they are designed from the live page.
const designLink = (p) => (own[p.slug] ? { path: '/admin/page-builder/live', query: { path: own[p.slug] } } : `/admin/page-builder/${p.id}`);
const card = (p) => ({ title: p.title, sub: address(p.slug), meta: [`${p.designed ? 'Designed' : 'Text'} · ${date(p.updated_at)}`], status: p.status, image: p.hero_image, icon: 'file', to: designLink(p) });
</script>

<template>
  <div class="space-y-6">
    <DashHero>
      <template #title>Page builder</template>
      <template #about>Create pages and design them by dragging in sections. A designed page shows the design under its banner, in place of its ordinary text.</template>
      <button type="button" class="btn-brand" :aria-expanded="creating" @click="creating = !creating"><Icon name="plus" class="size-4" />New page</button>
    </DashHero>

    <!-- ═══════════════ NEW PAGE ═══════════════ -->
    <form v-if="creating" class="panel flex flex-wrap items-end gap-3" @submit.prevent="create">
      <span class="grid size-11 place-items-center rounded-xl bg-[var(--adm-active)] text-[var(--adm-accent)]"><Icon name="file" class="size-5" /></span>
      <div class="min-w-60 grow"><FormField v-model="title" label="New page title" maxlength="190" placeholder="For example: Our warranty" required /></div>
      <button class="btn-brand" :disabled="busy"><Icon name="pencil" class="size-4" />Create and design</button>
      <button type="button" class="btn-line" @click="creating = false"><Icon name="close" class="size-4" />Cancel</button>
    </form>
    <ToastOn type="error" :text="error" />

    <!-- ═══════════════ FILTER CARDS ═══════════════ -->
    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4" role="group" aria-label="Filter pages">
      <button v-for="[key, label, icon, count] in filters" :key="key" type="button" class="panel flex items-center gap-3 text-left transition hover:-translate-y-0.5" :class="filter === key && '!border-[var(--adm-accent)]'" :aria-pressed="filter === key" @click="filter = key">
        <span class="grid size-11 shrink-0 place-items-center rounded-xl" :class="filter === key ? 'bg-[#1470d6] text-white' : 'bg-[var(--adm-active)] text-[var(--adm-accent)]'"><Icon :name="icon" class="size-5" /></span>
        <span><span class="block text-2xl leading-none tabular-nums">{{ count }}</span><span class="mt-1 block text-xs text-ink-soft">{{ label }}</span></span>
      </button>
    </div>

    <!-- ═══════════════ EDITABLE PAGES ═══════════════ -->
    <section>
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 class="section-title"><Icon name="file" class="size-5" />Your pages</h2>
        <label class="search-box"><Icon name="search" class="size-4" /><span class="sr-only">Search pages</span><input v-model="search" type="search" placeholder="Search pages…"></label>
      </div>
      <DashList :items="shown" :card="card" name="builder" pictures :empty="search || filter !== 'all' ? 'No pages match.' : 'No pages yet. Select New page.'">
        <template #actions="{ row }">
          <RouterLink :to="designLink(row)" class="mini-btn"><Icon name="star" class="size-3.5" />Design</RouterLink>
          <RouterLink :to="`/admin/content/pages/${row.id}`" class="mini-btn" :aria-label="`Details of ${row.title}`" title="Details"><Icon name="pencil" class="size-3.5" /></RouterLink>
          <a v-if="row.status === 'published'" :href="address(row.slug)" target="_blank" class="mini-btn" title="View on the website" :aria-label="`View ${row.title}`"><Icon name="eye" class="size-3.5" /></a>
          <button v-if="row.status === 'published'" type="button" class="mini-btn" :disabled="busy" title="Unpublish" :aria-label="`Unpublish ${row.title}`" @click="change(row, { status: 'draft' }, `Take “${row.title}” off the website?`)"><Icon name="download" class="size-3.5" /></button>
          <button v-if="row.designed" type="button" class="mini-btn" :disabled="busy" title="Remove design" :aria-label="`Remove the design of ${row.title}`" @click="change(row, { html: null }, `Remove the design of “${row.title}” and show its ordinary text again?`)"><Icon name="trash" class="size-3.5" /></button>
        </template>
      </DashList>
    </section>

    <!-- ═══════════════ EVERY PAGE OF THE WEBSITE, AS IT LOOKS NOW ═══════════════ -->
    <section>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 class="section-title"><Icon name="globe" class="size-5" />Website pages (edit as they look now)</h2>
        <form class="flex gap-2" @submit.prevent="openOther"><input v-model="other" class="input !w-72" aria-label="Another page address" placeholder="/services/waterproofing"><button class="btn-line"><Icon name="star" class="size-4" />Design</button></form>
      </div>
      <ul class="dash-grid" :data-cols="density">
        <li v-for="[label, to, icon, edit, what] in builtIn" :key="to" class="mini-card">
          <RouterLink :to="{ path: '/admin/page-builder/live', query: { path: to } }" class="flex grow items-start gap-2 p-2.5">
            <span class="mini-icon"><Icon :name="icon" class="size-3.5" /></span>
            <span class="min-w-0"><span class="block truncate text-xs">{{ label }}</span><span class="block truncate text-[11px] text-ink-soft">{{ to }}</span>
              <span v-if="designOf(to)" class="mini-status" :class="designOf(to).live ? 'is-good' : 'is-wait'">{{ designOf(to).live ? 'Designed' : 'Draft design' }}</span></span>
          </RouterLink>
          <div class="mini-actions">
            <RouterLink :to="{ path: '/admin/page-builder/live', query: { path: to } }" class="mini-btn"><Icon name="star" class="size-3.5" />Design</RouterLink>
            <RouterLink :to="edit" class="mini-btn" :title="`Edit: ${what}`" :aria-label="`Edit ${what}`"><Icon name="pencil" class="size-3.5" /></RouterLink>
            <a :href="to" target="_blank" class="mini-btn" :aria-label="`View ${label}`"><Icon name="eye" class="size-3.5" /></a>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
