<script setup>
const name = useRoute().params.resource;
const { data: schema } = useAdminData('/api/admin/schema');
const { data: rows, error } = useAdminData(`/api/admin/content/${name}`, []);
const resource = computed(() => schema.value?.[name]);
const search = ref('');
const shown = computed(() => (rows.value || []).filter((r) => JSON.stringify(resource.value?.columns.map((c) => r[c])).toLowerCase().includes(search.value.toLowerCase())));
const cell = (row, column) => {
  if (column === 'publish_at') {
    return row.publish_at && new Date(row.publish_at) > new Date() ? `Scheduled ${dateTime(row.publish_at)}` : dateTime(row.publish_at);
  }
  return row[column] ?? '—';
};

// ── Cards (4×4 to 8×8) or table ──
const hasPictures = computed(() => resource.value?.fields.some((f) => f.type === 'image'));
const heading = (row) => row[resource.value.titleField] || row.title || row.name || row.question || `#${row.id}`;
const extra = computed(() => resource.value.columns.filter((c) => c !== resource.value.titleField && c !== 'status'));
const label = (column) => column.replace(/_/g, ' ');
const card = (row) => ({
  title: heading(row), meta: extra.value.slice(0, 2).map((c) => `${label(c)}: ${cell(row, c)}`),
  status: row.status, image: row.image || row.hero_image || row.photo || '', icon: 'file', to: `/admin/content/${name}/${row.id}`,
});
// The home page has its own editor, so it is not opened in the page builder.
const OWN = { home: '/', about: '/about', 'why-choose-us': '/why-choose-us', industries: '/industries', testimonials: '/testimonials', 'privacy-policy': '/privacy', 'terms-and-conditions': '/terms' };
const PREFIX = { services: '/services/', projects: '/', locations: '/locations/', industries: '/industries/', posts: '/blog/', downloads: '/downloads/' };
// Where "Page builder" leads: pages with their own address, and services, projects and articles, are designed from the live page.
function designLink(row) {
  const path = name === 'pages' ? OWN[row.slug] : PREFIX[name] && `${PREFIX[name]}${row.slug}`;
  if (path) return { path: '/admin/page-builder/live', query: { path } };
  return name === 'pages' ? `/admin/page-builder/${row.id}` : null;
}
const designable = (row) => Boolean(designLink(row));
</script>

<template>
  <div v-if="resource" class="space-y-5">
    <DashHero>
      <template #title>{{ resource.label }}</template>
      <template #about>{{ (rows || []).length }} {{ (rows || []).length === 1 ? 'item' : 'items' }}</template>
      <RouterLink :to="`/admin/content/${name}/new`" class="btn-dark"><Icon name="plus" class="size-4" />Add new</RouterLink>
    </DashHero>

    <!-- ═══════════════ SEARCH ═══════════════ -->
    <label class="search-box w-fit"><Icon name="search" class="size-4" /><span class="sr-only">Search</span><input v-model="search" type="search" placeholder="Search…"></label>
    <ToastOn :text="error" />

    <!-- ═══════════════ CARDS OR TABLE ═══════════════ -->
    <DashList :items="shown" :card="card" :name="`content-${name}`" :pictures="hasPictures" empty="Nothing here yet.">
      <div class="panel overflow-x-auto">
      <table class="table">
        <thead><tr><th v-for="c in resource.columns" :key="c">{{ label(c) }}</th><th><span class="sr-only">Edit</span></th></tr></thead>
        <tbody>
          <tr v-for="row in shown" :key="row.id">
            <td v-for="(c, i) in resource.columns" :key="c">
              <RouterLink v-if="i === 0" :to="`/admin/content/${name}/${row.id}`" class="link">{{ cell(row, c) }}</RouterLink>
              <span v-else-if="c === 'status'" class="badge">{{ cell(row, c) }}</span>
              <template v-else>{{ cell(row, c) }}</template>
            </td>
            <td class="text-right whitespace-nowrap"><RouterLink v-if="designable(row)" :to="designLink(row)" class="mini-btn mr-1"><Icon name="star" class="size-3.5" />Page builder</RouterLink><RouterLink :to="`/admin/content/${name}/${row.id}`" class="icon-btn !inline-grid !size-9 border border-[var(--adm-line)]" :aria-label="`Edit ${heading(row)}`"><Icon name="pencil" class="size-4" /></RouterLink></td>
          </tr>
        </tbody>
      </table>
      </div>
      <template #actions="{ row }">
        <RouterLink :to="`/admin/content/${name}/${row.id}`" class="mini-btn"><Icon name="pencil" class="size-3.5" />Edit</RouterLink>
        <RouterLink v-if="designable(row)" :to="designLink(row)" class="mini-btn"><Icon name="star" class="size-3.5" />Page builder</RouterLink>
      </template>
    </DashList>
    <p v-if="!shown.length && search" class="panel text-center text-sm text-ink-soft">Nothing matches “{{ search }}”.</p>
  </div>
  <p v-else-if="error" role="alert" class="error-text">{{ error }}</p>
</template>
