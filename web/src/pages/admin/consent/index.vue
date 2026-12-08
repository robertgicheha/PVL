<script setup>
// Dashboard › CRM & Marketing › Cookie consent & audience. How visitors answer the cookie banner, who they are when
// they also sent a form, what they read (analytics consent only), and the marketing audience (marketing consent only).
const route = useRoute();
const router = useRouter();
const days = ref(Number(route.query.days) || 30);
const summary = ref(null);
const list = ref(null);
const error = ref('');
const filters = reactive({ consent: String(route.query.consent || ''), linked: String(route.query.linked || ''), interest: String(route.query.interest || ''), q: String(route.query.q || ''), page: Number(route.query.page) || 1 });

async function loadSummary() {
  try { summary.value = await adminFetch(`/api/admin/consent/summary?days=${days.value}`); error.value = ''; } catch (e) { error.value = errorText(e); }
}
async function loadList() {
  try {
    const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
    list.value = await adminFetch(`/api/admin/consent/visitors?${q}`);
  } catch (e) { error.value = errorText(e); }
}
let timer;
watch(days, () => { router.replace({ query: { ...route.query, days: days.value } }); loadSummary(); });
watch(() => [filters.consent, filters.linked, filters.interest, filters.page], () => { router.replace({ query: { days: days.value, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== 1)) } }); loadList(); });
watch(() => filters.q, () => { clearTimeout(timer); timer = setTimeout(() => { filters.page = 1; loadList(); }, 350); });
onMounted(() => { loadSummary(); loadList(); });

const pct = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');
const day = (value) => (value ? new Date(value).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }) : '');
const actionLabel = { accept_all: 'Accepted all', reject_all: 'Rejected all', custom: 'Chose categories', withdraw: 'Withdrew consent' };
const topicLabel = (t) => t.replace(/^(service|industry|location):/, (m, k) => `${k[0].toUpperCase()}${k.slice(1)}: `).replace(/-/g, ' ');

// ── Daily answers chart (stacked bars). Colours checked for colour-blind safety in light and dark mode. ──
const SERIES = [['accept_all', 'Accepted all'], ['custom', 'Chose categories'], ['reject_all', 'Rejected all']];
const chart = computed(() => {
  const rows = summary.value?.series || [];
  const max = Math.max(1, ...rows.map((d) => d.accept_all + d.custom + d.reject_all));
  return { rows, max };
});
const hover = ref(null);

// Tag the contacts in a segment, for a campaign
const tagForm = reactive({ interest: '', tag: '' });
const tagged = ref('');
async function tagSegment() {
  try {
    const r = await adminFetch('/api/admin/consent/tag', { method: 'POST', body: { ...tagForm } });
    tagged.value = `${r.tagged} contact${r.tagged === 1 ? '' : 's'} tagged "${r.tag}".`;
  } catch (e) { error.value = errorText(e); }
}
const exportUrl = computed(() => `/api/admin/consent/audience.csv${filters.interest ? `?interest=${encodeURIComponent(filters.interest)}` : ''}`);
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Cookie consent &amp; audience</template>
      <template #about>Every answer to the cookie banner is kept as proof of consent. Visitors who allow analytics build a profile of what they read; when they send a form they are linked to their contact. Only visitors who allowed marketing are in the marketing audience.</template>
      <label class="sr-only" for="consent-days">Period</label>
      <select id="consent-days" v-model.number="days" class="input !min-h-9 !w-auto py-1 text-xs">
        <option v-for="d in [7, 30, 90, 365]" :key="d" :value="d">Last {{ d }} days</option>
      </select>
      <button type="button" class="btn btn-line" @click="adminDownload(exportUrl)"><Icon name="download" class="size-4" />Export marketing audience (CSV)</button>
    </DashHero>
    <ToastOn type="error" :text="error" />

    <template v-if="summary">
      <!-- Headline figures -->
      <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Figures">
        <div class="panel">
          <p class="text-xs font-semibold text-ink-soft">Banner shown · {{ summary.days }} days</p>
          <p class="mt-1 text-3xl font-semibold tabular-nums">{{ summary.period.shown }}</p>
          <p class="mt-1 text-xs text-ink-soft">{{ summary.period.answered }} answered ({{ pct(summary.period.answered, summary.period.shown) }}) · {{ summary.period.settings_opened }} opened the categories</p>
        </div>
        <div class="panel">
          <p class="text-xs font-semibold text-ink-soft">Visitors on record</p>
          <p class="mt-1 text-3xl font-semibold tabular-nums">{{ summary.totals.visitors }}</p>
          <p class="mt-1 text-xs text-ink-soft">{{ summary.totals.linked }} linked to a contact · {{ summary.totals.withdraw }} withdrew</p>
        </div>
        <div class="panel">
          <p class="text-xs font-semibold text-ink-soft">Allow analytics</p>
          <p class="mt-1 text-3xl font-semibold tabular-nums">{{ pct(summary.totals.analytics, summary.totals.visitors) }}</p>
          <p class="mt-1 text-xs text-ink-soft">{{ summary.totals.analytics }} visitors · {{ summary.period.pageviews }} page views in the period</p>
        </div>
        <div class="panel">
          <p class="text-xs font-semibold text-ink-soft">Marketing audience</p>
          <p class="mt-1 text-3xl font-semibold tabular-nums">{{ summary.totals.marketing }}</p>
          <p class="mt-1 text-xs text-ink-soft">{{ pct(summary.totals.marketing, summary.totals.visitors) }} of visitors · {{ summary.totals.marketing_linked }} with contact details</p>
        </div>
      </section>

      <div class="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <!-- Daily answers -->
        <section class="panel">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-base font-semibold">Answers to the cookie banner, per day</h2>
            <ul class="flex flex-wrap gap-4 text-xs text-ink-soft" aria-label="Legend">
              <li v-for="[key, label] in SERIES" :key="key" class="flex items-center gap-1.5"><span class="legend-dot" :class="`c-${key}`" />{{ label }}</li>
            </ul>
          </div>
          <div class="relative mt-5 h-44" @mouseleave="hover = null">
            <div class="absolute inset-0 flex items-end gap-[2px]" role="img" :aria-label="`Daily answers over ${summary.days} days: ${summary.period.accept_all} accepted all, ${summary.period.custom} chose categories, ${summary.period.reject_all} rejected all.`">
              <div v-for="(d, i) in chart.rows" :key="d.day" class="flex h-full min-w-0 flex-1 cursor-default flex-col justify-end" @mouseenter="hover = i">
                <div class="flex flex-col-reverse gap-[2px]" :style="{ height: `${((d.accept_all + d.custom + d.reject_all) / chart.max) * 100}%` }">
                  <span v-for="[key] in SERIES" v-show="d[key]" :key="key" class="bar" :class="`c-${key}`" :style="{ flexGrow: d[key] }" />
                </div>
              </div>
            </div>
            <div v-if="hover !== null && chart.rows[hover]" class="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-[var(--adm-line)] bg-[var(--adm-surface)] px-3 py-2 text-xs shadow-lg" :style="{ left: `${((hover + 0.5) / chart.rows.length) * 100}%` }">
              <p class="font-semibold">{{ new Date(chart.rows[hover].day).toLocaleDateString('en-KE', { dateStyle: 'medium' }) }}</p>
              <p class="text-ink-soft">Shown {{ chart.rows[hover].shown }}</p>
              <p v-for="[key, label] in SERIES" :key="key" class="flex items-center gap-1.5"><span class="legend-dot" :class="`c-${key}`" />{{ label }}: {{ chart.rows[hover][key] }}</p>
              <p v-if="chart.rows[hover].withdraw">Withdrew: {{ chart.rows[hover].withdraw }}</p>
            </div>
          </div>
          <div class="mt-2 flex justify-between border-t border-[var(--adm-line)] pt-2 text-[11px] text-ink-soft">
            <span>{{ chart.rows[0] && new Date(chart.rows[0].day).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' }) }}</span>
            <span>Today</span>
          </div>
          <dl class="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div v-for="[key, label] in [...SERIES, ['withdraw', 'Withdrew']]" :key="key"><dt class="text-xs text-ink-soft">{{ label }}</dt><dd class="font-semibold tabular-nums">{{ summary.period[key] }} <span class="text-xs font-normal text-ink-soft">{{ pct(summary.period[key], summary.period.answered) }}</span></dd></div>
          </dl>
        </section>

        <!-- Interests -->
        <section class="panel">
          <h2 class="text-base font-semibold">What visitors read</h2>
          <p class="mt-1 text-xs text-ink-soft">Visitors who allowed analytics, by topic. Click a topic to list them.</p>
          <ul v-if="summary.interests.length" class="mt-4 space-y-2.5">
            <li v-for="t in summary.interests" :key="t.topic">
              <button type="button" class="w-full text-left" @click="filters.interest = t.topic; filters.page = 1">
                <span class="flex justify-between gap-3 text-sm"><span class="truncate capitalize">{{ topicLabel(t.topic) }}</span><span class="shrink-0 tabular-nums text-ink-soft">{{ t.visitors }} · {{ t.marketing }} mkt</span></span>
                <span class="mt-1 block h-1.5 rounded-full bg-[var(--adm-soft)]"><span class="block h-full rounded-full c-accept_all" :style="{ width: `${(t.visitors / summary.interests[0].visitors) * 100}%` }" /></span>
              </button>
            </li>
          </ul>
          <p v-else class="mt-4 text-sm text-ink-soft">No browsing recorded yet. It appears once visitors who allow analytics read the website.</p>
        </section>
      </div>

      <div class="grid gap-5 lg:grid-cols-2">
        <section class="panel">
          <h2 class="text-base font-semibold">Where visitors came from · {{ summary.days }} days</h2>
          <table class="mt-3 w-full text-sm">
            <thead><tr class="text-left text-xs text-ink-soft"><th class="py-1.5 font-semibold">Source</th><th class="py-1.5 text-right font-semibold">Visitors</th><th class="py-1.5 text-right font-semibold">Marketing</th><th class="py-1.5 text-right font-semibold">Sent a form</th></tr></thead>
            <tbody>
              <tr v-for="s in summary.sources" :key="s.source" class="border-t border-[var(--adm-line)]"><td class="py-1.5">{{ s.source }}</td><td class="py-1.5 text-right tabular-nums">{{ s.visitors }}</td><td class="py-1.5 text-right tabular-nums">{{ s.marketing }}</td><td class="py-1.5 text-right tabular-nums">{{ s.linked }}</td></tr>
              <tr v-if="!summary.sources.length"><td colspan="4" class="py-3 text-ink-soft">No new visitors in this period.</td></tr>
            </tbody>
          </table>
        </section>
        <section class="panel">
          <h2 class="text-base font-semibold">Tag a segment for a campaign</h2>
          <p class="mt-1 text-xs text-ink-soft">Adds a tag to the contacts in the marketing audience who read a topic. Campaigns still email only people whose email status is “subscribed”.</p>
          <form class="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]" @submit.prevent="tagSegment">
            <label class="text-xs font-semibold">Topic
              <select v-model="tagForm.interest" class="input mt-1 w-full">
                <option value="">Everyone in the audience</option>
                <option v-for="t in summary.interests" :key="t.topic" :value="t.topic">{{ topicLabel(t.topic) }}</option>
              </select>
            </label>
            <label class="text-xs font-semibold">Tag<input v-model="tagForm.tag" class="input mt-1 w-full" placeholder="interested-waterproofing" required /></label>
            <button class="btn btn-brand self-end">Tag contacts</button>
          </form>
          <p v-if="tagged" class="mt-3 text-sm" role="status">{{ tagged }}</p>
          <p class="mt-4 text-xs text-ink-soft">Devices: <template v-for="(d, i) in summary.devices" :key="d.device">{{ i ? ' · ' : '' }}{{ d.device }} {{ d.visitors }}</template></p>
        </section>
      </div>
    </template>

    <!-- Visitors -->
    <section class="panel space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <h2 class="mr-auto text-base font-semibold">Visitors</h2>
        <select v-model="filters.consent" class="input !min-h-9 !w-auto py-1 text-xs" aria-label="Consent" @change="filters.page = 1">
          <option value="">Any answer</option><option value="all">Accepted all</option><option value="marketing">Allow marketing</option>
          <option value="analytics">Allow analytics</option><option value="none">Rejected all</option><option value="withdrawn">Withdrew</option>
        </select>
        <select v-model="filters.linked" class="input !min-h-9 !w-auto py-1 text-xs" aria-label="Contact" @change="filters.page = 1">
          <option value="">With or without contact</option><option value="yes">Sent a form</option><option value="no">Anonymous</option>
        </select>
        <button v-if="filters.interest" type="button" class="btn btn-line !min-h-9 text-xs" @click="filters.interest = ''">Topic: {{ topicLabel(filters.interest) }} ✕</button>
        <label class="relative basis-56">
          <span class="sr-only">Search visitors</span>
          <Icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          <input v-model="filters.q" type="search" class="input !min-h-9 w-full py-1 pl-9 text-sm" placeholder="Name, email, phone or visitor id" />
        </label>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[46rem] text-sm">
          <thead><tr class="text-left text-xs text-ink-soft"><th class="py-2 font-semibold">Visitor</th><th class="py-2 font-semibold">Answer</th><th class="py-2 font-semibold">Allows</th><th class="py-2 text-right font-semibold">Visits</th><th class="py-2 text-right font-semibold">Pages</th><th class="py-2 font-semibold">First came from</th><th class="py-2 font-semibold">Last seen</th></tr></thead>
          <tbody>
            <tr v-for="v in list?.rows || []" :key="v.visitor_id" class="border-t border-[var(--adm-line)]">
              <td class="py-2"><router-link :to="`/admin/consent/${v.visitor_id}`" class="font-semibold text-brand-700 hover:underline">{{ v.name || `Visitor ${v.visitor_id.slice(0, 8)}` }}</router-link><span v-if="v.email || v.phone" class="block text-xs text-ink-soft">{{ v.email || `+${v.phone}` }}</span></td>
              <td class="py-2">{{ actionLabel[v.consent_action] || '–' }}</td>
              <td class="py-2"><span class="flex flex-wrap gap-1"><span v-for="[k, l] in [['analytics', 'Analytics'], ['marketing', 'Marketing'], ['functional', 'Chat & maps']]" v-show="v[k]" :key="k" class="rounded bg-[var(--adm-soft)] px-1.5 py-0.5 text-[11px]">{{ l }}</span><span v-if="!v.analytics && !v.marketing && !v.functional" class="text-xs text-ink-soft">Necessary only</span></span></td>
              <td class="py-2 text-right tabular-nums">{{ v.visits }}</td>
              <td class="py-2 text-right tabular-nums">{{ v.pageviews }}</td>
              <td class="py-2">{{ v.first_source || '–' }}</td>
              <td class="py-2 text-xs text-ink-soft">{{ day(v.last_seen) }}</td>
            </tr>
            <tr v-if="list && !list.rows.length"><td colspan="7" class="py-6 text-center text-ink-soft">No visitors match.</td></tr>
          </tbody>
        </table>
      </div>
      <nav v-if="list?.pages > 1" class="flex items-center justify-between text-sm" aria-label="Pages">
        <button type="button" class="btn btn-line" :disabled="filters.page <= 1" @click="filters.page--">Newer</button>
        <span class="text-ink-soft">Page {{ list.page }} of {{ list.pages }} · {{ list.total }} visitors</span>
        <button type="button" class="btn btn-line" :disabled="filters.page >= list.pages" @click="filters.page++">Older</button>
      </nav>
    </section>
  </div>
</template>

<style scoped>
.bar { display: block; min-height: 2px; border-radius: 2px 2px 0 0; }
.legend-dot { display: inline-block; width: 0.6rem; height: 0.6rem; border-radius: 2px; }
.c-accept_all { background: #0b8fcf; }
.c-custom { background: #d97a1f; }
.c-reject_all { background: #b0457a; }
:global(.admin-dark) .c-accept_all { background: #1f9ad8; }
:global(.admin-dark) .c-custom { background: #d9802a; }
:global(.admin-dark) .c-reject_all { background: #c85a8e; }
</style>
