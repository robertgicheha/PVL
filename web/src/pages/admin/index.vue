<template>
  <div class="space-y-5">
    <!-- ═══════════════ HEADING ═══════════════ -->
    <DashHero>
      <template #title>{{ user?.role === 'editor' ? 'Editor Dashboard' : 'Admin Dashboard' }}</template>
      <template #about>Welcome back, {{ firstName }}! Here's what's happening with your website.</template>
      <p v-if="data?.from" class="rounded-lg bg-[var(--adm-soft)] px-3 py-2 text-xs font-medium">{{ period(data.from, data.to) }}</p>
    </DashHero>
    <label class="flex items-center gap-2 text-sm md:hidden">Period
      <select v-model.number="range" class="input !w-auto"><option :value="7">Last 7 days</option><option :value="30">Last 30 days</option><option :value="90">Last 90 days</option><option :value="365">Last 12 months</option></select>
    </label>

    <ToastOn type="error" :text="error" />
    <p v-if="off.length" class="rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Alerts are not being delivered by <strong>{{ off.join(', ') }}</strong>. Enquiries are still saved here. Add the provider keys in Settings.
    </p>
    <p v-if="!data && !error" class="panel text-sm text-ink-soft" role="status">Loading…</p>

    <!-- ═══════════════ WEBSITE CONTENT ═══════════════ -->
    <ul v-if="data?.content" class="grid gap-4 sm:grid-cols-3">
      <li v-for="[key, label] in [['projects', 'Published projects'], ['posts', 'Published articles'], ['services', 'Published services']]" :key="key">
        <RouterLink :to="`/admin/content/${key}`" class="panel block"><p class="text-sm text-ink-soft">{{ label }}</p><p class="mt-1 text-3xl font-bold">{{ data.content[key] }}</p></RouterLink>
      </li>
    </ul>

    <template v-if="data?.kpis">
      <!-- ═══════════════ FIGURE CARDS ═══════════════ -->
      <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <li v-for="card in cards" :key="card.label">
          <RouterLink :to="card.to" class="panel block transition hover:-translate-y-0.5">
            <div class="flex items-center gap-3.5">
              <span class="grid size-12 shrink-0 place-items-center rounded-xl text-white" :style="{ background: card.color }"><Icon :name="card.icon" class="size-6" /></span>
              <div class="min-w-0 grow">
                <p class="text-xs text-ink-soft">{{ card.label }}</p>
                <p class="text-2xl font-bold tracking-tight">{{ card.value }}</p>
              </div>
              <DashSpark :values="card.series" :color="card.color" />
            </div>
            <p class="mt-3 flex flex-wrap items-center gap-x-2 text-xs">
              <span v-if="card.change !== null" class="inline-flex items-center gap-0.5 font-bold" :class="card.change < 0 ? 'text-[var(--adm-down)]' : 'text-[var(--adm-up)]'">
                <Icon name="up" class="size-3.5" :class="card.change < 0 && 'rotate-180'" />{{ Math.abs(card.change) }}{{ card.unit }}
              </span>
              <span class="text-ink-soft">{{ card.change === null ? 'Nothing earlier to compare with' : `vs ${period(data.previousFrom, data.previousTo)}` }}</span>
            </p>
          </RouterLink>
        </li>
      </ul>

      <!-- ═══════════════ CHARTS ═══════════════ -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-[1.35fr_1.05fr_1fr]">
        <section class="panel min-w-0 lg:col-span-2 2xl:col-span-1">
          <div class="mb-3 flex items-center justify-between"><h2>Enquiries Overview</h2><span class="text-xs text-ink-soft">{{ data.days > 90 ? 'Weekly' : 'Daily' }}</span></div>
          <DashArea :points="trend" name="Enquiries" />
        </section>
        <section class="panel min-w-0">
          <h2 class="mb-3">Enquiries by Stage</h2>
          <ul class="flex h-[230px] items-end gap-3">
            <li v-for="bar in bars" :key="bar.stage" class="flex h-full min-w-0 flex-1">
              <RouterLink :to="{ path: '/admin/leads', query: { stage: bar.stage } }" class="group flex size-full flex-col items-center justify-end gap-1.5" :aria-label="`${bar.total} ${bar.stage}`">
                <span class="text-xs font-bold">{{ bar.total }}</span>
                <span class="w-full max-w-9 rounded-t-[4px] transition group-hover:opacity-80" :style="{ height: `${bar.height}%`, minHeight: '2px', background: bar.color }" />
                <span class="max-w-full truncate text-[0.68rem] text-ink-soft capitalize">{{ bar.stage }}</span>
              </RouterLink>
            </li>
          </ul>
        </section>
        <section class="panel min-w-0">
          <h2 class="mb-4">Enquiries by Source</h2>
          <DashDonut :items="data.sources" unit="Enquiries" />
        </section>
      </div>

      <!-- ═══════════════ LISTS ═══════════════ -->
      <div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 2xl:grid-cols-[1.35fr_1.05fr_1fr]">
        <!-- Recent enquiries -->
        <section class="panel min-w-0 lg:col-span-2 2xl:col-span-1">
          <div class="mb-3 flex items-center justify-between"><h2>Recent Enquiries</h2><RouterLink to="/admin/leads" class="rounded-lg bg-[var(--adm-soft)] px-3 py-1.5 text-xs font-semibold">View All</RouterLink></div>
          <div class="relative overflow-x-auto">
            <table v-if="data.recent.length" class="table">
              <thead><tr><th scope="col">Customer</th><th scope="col" class="max-sm:hidden">Received</th><th scope="col">Stage</th><th scope="col"><span class="sr-only">Open</span></th></tr></thead>
              <tbody>
                <tr v-for="lead in data.recent" :key="lead.id">
                  <td><span class="flex items-center gap-2"><span class="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--adm-active)] text-[0.65rem] font-bold text-[var(--adm-accent)]">{{ initials(lead.name) }}</span><span class="min-w-0"><span class="block truncate text-xs font-semibold">{{ lead.name }}</span><span class="block max-w-44 truncate text-[0.68rem] text-ink-soft">{{ lead.ref }} · {{ lead.service || lead.type }}</span></span></span></td>
                  <td class="text-xs whitespace-nowrap max-sm:hidden">{{ shortDate(lead.created_at) }}</td>
                  <td><span class="stage" :style="{ '--tone': stageColor(lead.stage) }">{{ lead.stage }}</span></td>
                  <td><RouterLink :to="{ path: '/admin/leads', query: { id: lead.id } }" class="icon-btn !size-8" :aria-label="`Open ${lead.ref}`"><Icon name="arrow" class="size-4" /></RouterLink></td>
                </tr>
              </tbody>
            </table>
            <p v-else class="py-6 text-center text-sm text-ink-soft">No enquiries yet.</p>
          </div>
        </section>

        <!-- Services and schedule -->
        <div class="min-w-0 space-y-4">
          <section class="panel">
            <h2 class="mb-3">Top Services</h2>
            <p v-if="!data.services.length" class="text-sm text-ink-soft">No enquiries in this period.</p>
            <ul class="space-y-3">
              <li v-for="s in data.services" :key="s.label" class="grid grid-cols-[minmax(0,1fr)_minmax(3rem,1fr)_auto] items-center gap-3 text-xs">
                <span class="truncate" :title="s.label">{{ s.label }}</span>
                <span class="h-1.5 overflow-hidden rounded-full bg-[var(--adm-soft)]"><span class="block h-full rounded-full bg-[var(--series-1)]" :style="{ width: `${share(s.total)}%` }" /></span>
                <span class="w-14 text-right tabular-nums"><strong>{{ s.total }}</strong> <span class="text-ink-soft">{{ share(s.total) }}%</span></span>
              </li>
            </ul>
          </section>
          <section class="panel">
            <div class="mb-3 flex items-center justify-between"><h2>Upcoming Schedule</h2><RouterLink to="/admin/bookings" class="rounded-lg bg-[var(--adm-soft)] px-3 py-1.5 text-xs font-semibold">View Calendar</RouterLink></div>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-[12.5rem_minmax(0,1fr)] 2xl:grid-cols-1">
              <div>
                <div class="mb-2 flex items-center justify-between text-xs font-semibold">
                  <button type="button" class="icon-btn !size-7" aria-label="Previous month" @click="month--"><Icon name="left" class="size-4" /></button>
                  {{ calendar.title }}
                  <button type="button" class="icon-btn !size-7" aria-label="Next month" @click="month++"><Icon name="right" class="size-4" /></button>
                </div>
                <div class="mx-auto grid max-w-60 grid-cols-7 gap-y-1 text-center text-[0.68rem]">
                  <span v-for="d in ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']" :key="d" class="text-ink-soft">{{ d }}</span>
                  <span v-for="day in calendar.days" :key="day.key" class="relative mx-auto grid size-6 place-items-center rounded-full" :class="[!day.inMonth && 'text-ink-soft opacity-50', day.today && 'bg-[#1470d6] font-bold text-white']" :title="day.count ? `${day.count} booking${day.count > 1 ? 's' : ''}` : undefined">
                    {{ day.number }}<span v-if="day.count" class="absolute -bottom-0.5 size-1.5 rounded-full bg-[var(--series-5)]" />
                  </span>
                </div>
              </div>
              <ul class="space-y-2.5 self-center">
                <li v-for="(b, i) in data.upcoming" :key="b.id">
                  <RouterLink :to="{ path: '/admin/leads', query: { id: b.lead_id } }" class="flex items-center gap-2.5 text-xs">
                    <span class="size-2.5 shrink-0 rounded-full" :style="{ background: `var(--series-${(i % 5) + 1})` }" />
                    <span class="min-w-0 grow"><span class="block truncate font-semibold">{{ b.name }}</span><span class="block text-ink-soft capitalize">{{ b.kind.replace('_', ' ') }}</span></span>
                    <span class="text-right text-ink-soft">{{ dateTime(b.slot) }}</span>
                  </RouterLink>
                </li>
                <li v-if="!data.upcoming.length" class="text-sm text-ink-soft">No visits booked.</li>
              </ul>
            </div>
          </section>
        </div>

        <!-- Activity and follow-ups -->
        <div class="min-w-0 space-y-4">
          <section class="panel">
            <h2 class="mb-3">Activity Feed</h2>
            <p v-if="!data.feed.length" class="text-sm text-ink-soft">Nothing has happened yet.</p>
            <ul class="space-y-3">
              <li v-for="(item, i) in data.feed" :key="i" class="flex items-center gap-2.5 text-xs">
                <span class="grid size-7 shrink-0 place-items-center rounded-lg text-white" :style="{ background: feedStyle[item.kind][1] }"><Icon :name="feedStyle[item.kind][0]" class="size-4" /></span>
                <span class="min-w-0 grow">{{ item.text }}</span>
                <span class="shrink-0 text-ink-soft">{{ ago(item.at) }}</span>
              </li>
            </ul>
          </section>
          <section class="panel">
            <div class="mb-3 flex items-center justify-between"><h2>Follow-ups</h2><RouterLink to="/admin/leads" class="rounded-lg bg-[var(--adm-soft)] px-3 py-1.5 text-xs font-semibold">View All</RouterLink></div>
            <p v-if="!data.followUps.length" class="text-sm text-ink-soft">No follow-ups set. Add a reminder on an enquiry.</p>
            <ul class="space-y-3">
              <li v-for="f in data.followUps" :key="f.id">
                <RouterLink :to="{ path: '/admin/leads', query: { id: f.id } }" class="flex items-center gap-2.5 text-xs">
                  <Icon name="calendar" class="size-4 shrink-0 text-ink-soft" />
                  <span class="min-w-0 grow truncate">{{ f.name }} · {{ f.ref }}</span>
                  <span class="stage" :style="{ '--tone': isDue(f.follow_up_at) ? 'var(--series-5)' : 'var(--series-1)' }">{{ isDue(f.follow_up_at) ? 'Due' : shortDate(f.follow_up_at) }}</span>
                </RouterLink>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </template>

    <!-- ═══════════════ WEBSITE METRICS (the same as Insights › Website metrics), after the overview above ═══════════════ -->
    <section v-if="data" class="space-y-4 rounded-2xl border border-[var(--adm-line)] p-4 sm:p-5" aria-label="Website metrics">
      <WebsiteMetrics embedded />
    </section>

    <!-- ═══════════════ ADMIN ONLY: website health, security, server logs, calendar, notifications ═══════════════ -->
    <SystemPanels v-if="data && user?.role === 'admin'" />
  </div>
</template>

<script setup>
// The dashboard home: /admin for admins and sales staff, /editor for editors (the same screen).
import WebsiteMetrics from './metrics.vue';
import SystemPanels from '../../components/admin/SystemPanels.vue';

const user = useAdminUser();
const firstName = computed(() => String(user.value?.name || '').split(' ')[0] || 'there');
const range = useState('admin-range', () => 30);
const { data, error, load } = useAdminData(() => `/api/admin/dashboard?days=${range.value}`);
watch(range, load);

const channels = ref({});
const bookings = ref([]);
onMounted(async () => {
  channels.value = (await adminFetch('/api/admin/overview').catch(() => null))?.channels || {};
  bookings.value = await adminFetch('/api/admin/bookings').catch(() => []);
});
const off = computed(() => Object.entries(channels.value).filter(([, on]) => !on).map(([name]) => name));

// ── Dates (Nairobi time) ──
const day = (iso, options) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', ...options });
const period = (from, to) => `${day(from)} – ${day(to, { year: 'numeric' })}`;
const shortDate = (value) => new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
const isDue = (value) => new Date(value) <= new Date();
function ago(value) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(value)) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ago`;
  return `${Math.round(minutes / 1440)}d ago`;
}
const initials = (name) => String(name).split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');

// ── Figure cards: edit this list to change what the top row shows ──
const change = (now, before) => (before ? Math.round(((now - before) / before) * 1000) / 10 : null);
const cards = computed(() => {
  const k = data.value.kpis;
  const count = (label, icon, color, figure, to) => ({ label, icon, color, to, value: figure.value.toLocaleString('en-KE'), series: figure.series, change: change(figure.value, figure.previous), unit: '%' });
  return [
    count('Enquiries', 'inbox', 'var(--series-1)', k.leads, '/admin/leads'),
    count('Bookings', 'calendar', 'var(--series-3)', k.bookings, '/admin/bookings'),
    count('Contact clicks', 'pointer', 'var(--series-2)', k.clicks, '/admin/analytics'),
    {
      label: 'Conversion (won)', icon: 'target', color: 'var(--series-5)', to: '/admin/leads', value: `${k.conversion.value}%`, series: k.conversion.series,
      change: k.leads.previous ? Math.round((k.conversion.value - k.conversion.previous) * 10) / 10 : null, unit: ' pts',
    },
  ];
});

// ── Charts ──
const trend = computed(() => {
  const { keys, kpis } = data.value;
  const size = data.value.days > 90 ? 7 : 1;
  const points = [];
  for (let i = 0; i < keys.length; i += size) points.push({ label: day(keys[i]), value: kpis.leads.series.slice(i, i + size).reduce((a, b) => a + b, 0) });
  return points;
});
const stages = ['new', 'contacted', 'quoted', 'won', 'lost'];
const stageColor = (stage) => `var(--series-${[1, 4, 3, 2, 5][stages.indexOf(stage)] || 1})`;
const bars = computed(() => {
  const totals = stages.map((stage) => Number(data.value.stages.find((s) => s.stage === stage)?.total || 0));
  const max = Math.max(1, ...totals);
  return stages.map((stage, i) => ({ stage, total: totals[i], height: (totals[i] / max) * 78, color: stageColor(stage) }));
});
const share = (total) => (data.value.kpis.leads.value ? Math.round((Number(total) / data.value.kpis.leads.value) * 100) : 0);
const feedStyle = { lead: ['inbox', 'var(--series-2)'], booking: ['calendar', 'var(--series-1)'], subscriber: ['mail', 'var(--series-3)'], problem: ['bell', 'var(--series-5)'] };

// ── Calendar ──
const month = ref(0); // months from the current one
const eat = (value) => new Date(new Date(value).getTime() + 3 * 3600000).toISOString().slice(0, 10);
const calendar = computed(() => {
  const today = eat(Date.now());
  const first = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + month.value, 1));
  const start = first.getTime() - first.getUTCDay() * 86400000;
  const booked = {};
  for (const b of bookings.value) if (b.status !== 'cancelled') booked[eat(b.slot)] = (booked[eat(b.slot)] || 0) + 1;
  const cells = first.getUTCDay() + new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate() > 35 ? 42 : 35;
  return {
    title: first.toLocaleDateString('en-KE', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    days: Array.from({ length: cells }, (_, i) => {
      const date = new Date(start + i * 86400000);
      const key = date.toISOString().slice(0, 10);
      return { key, number: date.getUTCDate(), inMonth: date.getUTCMonth() === first.getUTCMonth(), today: key === today, count: booked[key] || 0 };
    }),
  };
});
</script>
