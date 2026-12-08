<script setup>
// WEBSITE METRICS. The website's own visit counter, plus Google Analytics 4, Search Console, Microsoft Clarity and
// Bing Webmaster Tools when they are connected (Settings > Metrics).
// `embedded`: shown on the dashboard home (/admin and /editor) under a small heading instead of the banner.
const props = defineProps({ embedded: { type: Boolean, default: false } });
const days = ref(28);
const { data, error, load } = useAdminData(() => `/api/admin/metrics?days=${days.value}`);
watch(days, load);
const user = useAdminUser();
const busy = ref(false);
async function refresh() {
  busy.value = true;
  try {
    const result = await adminFetch('/api/admin/metrics/refresh', { method: 'POST', silent: true });
    await load();
    error.value = result.errors.join(' — ');
    if (!result.errors.length) toast.success('Updated');
  } catch (e) { error.value = errorText(e); }
  busy.value = false;
}

const RANGES = [[7, '7 days'], [28, '28 days'], [90, '3 months'], [365, '12 months']];
const num = (v) => Number(v || 0).toLocaleString('en-KE');
const pct = (v) => `${(Number(v || 0) * 100).toFixed(1)}%`;
const duration = (s) => { const n = Math.round(Number(s) || 0); return n >= 60 ? `${Math.floor(n / 60)}m ${n % 60}s` : `${n}s`; };
const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
const change = (now, before) => (before ? Math.round(((now - before) / before) * 100) : null);

const own = computed(() => data.value?.own);
const ga4 = computed(() => data.value?.ga4);
const gsc = computed(() => data.value?.searchConsole);
const bing = computed(() => data.value?.bing);
const clarity = computed(() => data.value?.clarity);
const connected = computed(() => data.value?.status || {});

// Which source drives the main charts: Google Analytics when connected, else the website's own counter.
const source = ref('auto');
const useGa = computed(() => (source.value === 'ga4' || source.value === 'auto') && Boolean(ga4.value));

const tiles = computed(() => {
  if (!data.value) return [];
  const o = own.value;
  if (useGa.value) {
    const t = ga4.value.totals;
    return [
      ['Visitors', num(t.activeUsers), null], ['New visitors', num(t.newUsers), null], ['Visits (sessions)', num(t.sessions), null],
      ['Page views', num(t.screenPageViews), null], ['Average visit', duration(t.averageSessionDuration), null], ['Engaged visits', pct(t.engagementRate), null],
    ];
  }
  return [
    ['Visitors', num(o.totals.visits), change(o.totals.visits, o.previous.visits)], ['New visitors', num(o.totals.newVisitors), change(o.totals.newVisitors, o.previous.newVisitors)],
    ['Page views', num(o.totals.views), change(o.totals.views, o.previous.views)],
    ['Pages per visitor', o.totals.visits ? (o.totals.views / o.totals.visits).toFixed(1) : '0', null],
  ];
});

const daily = computed(() => (useGa.value
  ? (ga4.value.daily || []).map((d) => ({ label: dayLabel(d.day), value: d.users }))
  : (own.value?.daily || []).map((d) => ({ label: dayLabel(d.day), value: Number(d.visits) }))));
const monthly = computed(() => (useGa.value
  ? (ga4.value.monthly || []).map((m) => ({ label: m.month, value: m.users }))
  : (own.value?.monthly || []).map((m) => ({ label: m.month, value: Number(m.visits) }))));
const pick = (gaKey, ownKey) => (useGa.value ? ga4.value[gaKey] || [] : (own.value?.[ownKey] || []).map((r) => ({ label: r.label, value: Number(r.value) })));
const pages = computed(() => pick('pages', 'pages'));
const browsers = computed(() => pick('browsers', 'browsers'));
const systems = computed(() => pick('systems', 'systems'));
const sources = computed(() => (useGa.value ? ga4.value.channels || [] : pick('', 'sources')));
const places = computed(() => (useGa.value ? ga4.value.cities || [] : pick('', 'countries')));

// Devices as a donut: phone, computer, tablet (largest first; anything else joins "Other").
const DEVICE = { mobile: 'Mobile', desktop: 'Computer', tablet: 'Tablet', smarttv: 'TV' };
const devices = computed(() => {
  const list = pick('devices', 'devices').map((d) => ({ label: DEVICE[String(d.label).toLowerCase()] || d.label || 'Other', total: Number(d.value) })).filter((d) => d.total > 0);
  const top = list.slice(0, 3);
  const rest = list.slice(3).reduce((n, d) => n + d.total, 0);
  return rest ? [...top, { label: 'Other', total: rest }] : top;
});
const mobileShare = computed(() => {
  const total = devices.value.reduce((n, d) => n + d.total, 0);
  const phone = devices.value.find((d) => d.label === 'Mobile')?.total || 0;
  return total ? Math.round((phone / total) * 100) : null;
});

const searchDaily = computed(() => (gsc.value?.daily || []).map((d) => ({ label: dayLabel(d.label), value: d.clicks })));
const bingDaily = computed(() => (bing.value?.daily || []).map((d) => ({ label: dayLabel(d.day), value: d.clicks })));
const queryRows = (rows) => (rows || []).slice(0, 15).map((q) => ({ query: q.label, clicks: num(q.clicks), impressions: num(q.impressions), ctr: q.ctr != null ? pct(q.ctr) : (q.impressions ? pct(q.clicks / q.impressions) : '—'), position: q.position ? Number(q.position).toFixed(1) : '—' }));
const missing = computed(() => [['ga4', 'Google Analytics'], ['searchConsole', 'Search Console'], ['clarity', 'Microsoft Clarity'], ['bing', 'Bing Webmaster Tools']].filter(([k]) => !connected.value[k]).map(([, n]) => n));
</script>

<template>
  <div class="space-y-5">
    <DashHero v-if="!props.embedded">
      <template #title>Website metrics</template>
    </DashHero>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 v-if="props.embedded" class="flex flex-wrap items-baseline gap-x-3 text-lg font-bold">Website metrics <RouterLink to="/admin/metrics" class="text-xs font-semibold text-[var(--adm-accent)] hover:underline">Open the full page →</RouterLink></h2>
      <div class="flex flex-wrap items-center gap-2" :class="!props.embedded && 'ml-auto'">
        <div role="group" aria-label="Period" class="flex rounded-xl border border-[var(--adm-line)] p-0.5">
          <button v-for="[value, label] in RANGES" :key="value" type="button" class="rounded-lg px-3 py-1.5 text-xs font-semibold" :class="days === value ? 'bg-[var(--series-1)] text-white' : ''" :aria-pressed="days === value" @click="days = value">{{ label }}</button>
        </div>
        <select v-if="ga4" v-model="source" class="input !min-h-9 !w-auto text-xs" aria-label="Data source for the charts">
          <option value="auto">Google Analytics</option><option value="own">Website counter</option>
        </select>
        <button v-if="user?.role === 'admin'" type="button" class="btn-dark" :disabled="busy" @click="refresh"><Icon name="refresh" class="size-4" />{{ busy ? 'Updating…' : 'Refresh' }}</button>
      </div>
    </div>
    <ToastOn type="error" :text="error" />

    <template v-if="data">
      <p v-if="missing.length" class="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-900">
        Not connected yet: {{ missing.join(', ') }}. <RouterLink v-if="user?.role === 'admin'" to="/admin/settings/metrics" class="font-semibold underline">Connect them in Settings › Metrics</RouterLink>.
        <template v-if="!ga4"> Until then the charts use the website's own visit counter (no cookies, bots excluded).</template>
      </p>

      <!-- Headline figures -->
      <section aria-label="Headline figures" class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <div v-for="[label, value, delta] in tiles" :key="label" class="panel !p-4">
          <p class="text-xs text-ink-soft">{{ label }}</p>
          <p class="mt-1 text-2xl font-extrabold tabular-nums">{{ value }}</p>
          <p v-if="delta !== null" class="mt-1 text-xs" :class="delta >= 0 ? 'text-green-700' : 'text-red-700'">{{ delta >= 0 ? '▲' : '▼' }} {{ Math.abs(delta) }}% <span class="text-ink-soft">vs previous {{ days }} days</span></p>
        </div>
        <div v-if="mobileShare !== null" class="panel !p-4">
          <p class="text-xs text-ink-soft">On mobile phones</p>
          <p class="mt-1 text-2xl font-extrabold tabular-nums">{{ mobileShare }}%</p>
        </div>
      </section>
      <p class="text-xs text-ink-soft">Source: {{ useGa ? `Google Analytics 4, updated ${dateTime(ga4.fetchedAt)}` : 'the website’s own visit counter, live' }}.</p>

      <div class="grid gap-5 xl:grid-cols-2">
        <section class="panel"><h2 class="mb-3">Visitors per day</h2><DashArea :points="daily" name="Visitors" /></section>
        <section class="panel"><h2 class="mb-3">Monthly visitors (12 months)</h2><MetricColumns :items="monthly" name="Visitors" /></section>
      </div>

      <div class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <section class="panel"><h2 class="mb-3">Devices</h2><DashDonut v-if="devices.length" :items="devices" unit="Visitors" /><p v-else class="text-sm text-ink-soft">No data yet.</p></section>
        <section class="panel"><h2 class="mb-3">Browsers</h2><MetricBars :items="browsers" /></section>
        <section class="panel"><h2 class="mb-3">Operating systems</h2><MetricBars :items="systems" /></section>
        <section class="panel"><h2 class="mb-3">{{ useGa ? 'Traffic channels' : 'Where visitors came from' }}</h2><MetricBars :items="sources" /></section>
        <section class="panel xl:col-span-2"><h2 class="mb-3">Top pages</h2><MetricBars :items="pages" :limit="12" unit="views" /></section>
        <section class="panel"><h2 class="mb-3">{{ useGa ? 'Top cities' : 'Countries' }}</h2><MetricBars :items="places" /></section>
      </div>

      <!-- Google Search Console -->
      <template v-if="gsc">
        <h2 class="pt-2 text-lg font-bold">Google Search <span class="text-xs font-normal text-ink-soft">updated {{ dateTime(gsc.fetchedAt) }}</span></h2>
        <section aria-label="Google Search figures" class="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div v-for="[label, value] in [['Clicks from Google', num(gsc.totals.clicks)], ['Times shown in Google', num(gsc.totals.impressions)], ['Click rate', pct(gsc.totals.ctr)], ['Average position', Number(gsc.totals.position || 0).toFixed(1)]]" :key="label" class="panel !p-4">
            <p class="text-xs text-ink-soft">{{ label }}</p><p class="mt-1 text-2xl font-extrabold tabular-nums">{{ value }}</p>
          </div>
        </section>
        <div class="grid gap-5 xl:grid-cols-2">
          <section class="panel"><h2 class="mb-3">Clicks from Google per day</h2><DashArea :points="searchDaily" name="Clicks" /></section>
          <section class="panel"><h2 class="mb-3">Pages clicked in Google</h2><MetricBars :items="(gsc.pages || []).map((p) => ({ label: p.label, value: p.clicks }))" unit="clicks" /></section>
        </div>
        <AdminList title="Google searches that found the website" :rows="queryRows(gsc.queries)" :columns="[['query', 'Search'], ['clicks', 'Clicks'], ['impressions', 'Shown'], ['ctr', 'Click rate'], ['position', 'Position']]" />
      </template>

      <!-- Bing -->
      <template v-if="bing">
        <h2 class="pt-2 text-lg font-bold">Bing (and Copilot, DuckDuckGo, Yahoo) <span class="text-xs font-normal text-ink-soft">updated {{ dateTime(bing.fetchedAt) }}</span></h2>
        <section aria-label="Bing figures" class="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div v-for="[label, value] in [['Clicks from Bing', num(bing.totals.clicks)], ['Times shown in Bing', num(bing.totals.impressions)], ['Pages in Bing’s index', bing.totals.indexed ?? '—'], ['Crawl errors', bing.totals.crawlErrors ?? '—']]" :key="label" class="panel !p-4">
            <p class="text-xs text-ink-soft">{{ label }}</p><p class="mt-1 text-2xl font-extrabold tabular-nums">{{ value }}</p>
          </div>
        </section>
        <div class="grid gap-5 xl:grid-cols-2">
          <section class="panel"><h2 class="mb-3">Clicks from Bing per day</h2><DashArea :points="bingDaily" name="Clicks" /></section>
          <section class="panel"><h2 class="mb-3">Pages clicked in Bing</h2><MetricBars :items="(bing.pages || []).map((p) => ({ label: p.label, value: p.clicks }))" unit="clicks" /></section>
        </div>
        <AdminList title="Bing searches that found the website" :rows="queryRows(bing.queries)" :columns="[['query', 'Search'], ['clicks', 'Clicks'], ['impressions', 'Shown'], ['ctr', 'Click rate'], ['position', 'Position']]" />
      </template>

      <!-- Clarity -->
      <template v-if="clarity">
        <h2 class="pt-2 text-lg font-bold">Microsoft Clarity, last 3 days <span class="text-xs font-normal text-ink-soft">updated {{ dateTime(clarity.fetchedAt) }}</span></h2>
        <section aria-label="Clarity figures" class="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
          <div v-for="[label, value] in [['Sessions', num(clarity.totals.sessions)], ['Users', num(clarity.totals.users)], ['Scroll depth', `${Math.round(clarity.totals.scrollDepth || 0)}%`], ['Active time', duration(clarity.totals.engagementSeconds)], ['Rage clicks', num(clarity.totals.rageClicks)], ['Dead clicks', num(clarity.totals.deadClicks)], ['Quick backs', num(clarity.totals.quickBacks)], ['Script errors', num(clarity.totals.scriptErrors)]]" :key="label" class="panel !p-4">
            <p class="text-xs text-ink-soft">{{ label }}</p><p class="mt-1 text-xl font-extrabold tabular-nums">{{ value }}</p>
          </div>
        </section>
        <div class="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <section class="panel"><h2 class="mb-3">Devices</h2><MetricBars :items="clarity.devices || []" /></section>
          <section class="panel"><h2 class="mb-3">Browsers</h2><MetricBars :items="clarity.browsers || []" /></section>
          <section class="panel"><h2 class="mb-3">Systems</h2><MetricBars :items="clarity.systems || []" /></section>
          <section class="panel"><h2 class="mb-3">Popular pages</h2><MetricBars :items="clarity.pages || []" /></section>
        </div>
      </template>
    </template>
  </div>
</template>
