<script setup>
// The admin's dashboard panels under the website metrics: website health, security, the newest server log lines,
// the next two weeks (visits, follow-ups, blog posts), and the newest notifications. Data: GET /api/admin/system-summary.
import { timeAgo, useAlerts } from '../../composables/useAlerts.js';

const { data, error } = useAdminData('/api/admin/system-summary');
const { alerts: notes } = useAlerts();
const bytes = (n) => (n > 1073741824 ? `${(n / 1073741824).toFixed(1)} GB` : `${Math.round(n / 1048576)} MB`);
const duration = (s) => (s > 86400 ? `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h` : s > 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.max(1, Math.floor(s / 60))}m`);
const day = (value) => new Date(value).toLocaleString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Nairobi' });
const kindColour = { visit: 'var(--series-1)', 'follow-up': 'var(--series-5)', post: 'var(--series-2)', 'planned post': 'var(--series-3)' };
const memoryUsed = computed(() => (data.value ? Math.round((1 - data.value.health.memory.free / data.value.health.memory.total) * 100) : 0));
const securityTiles = computed(() => {
  const s = data.value?.security;
  if (!s) return [];
  return [
    { label: 'Sign-ins (24 h)', value: s.signIns, tone: '' },
    { label: 'Failed sign-ins (24 h)', value: s.failed, tone: s.failed >= s.maxAttempts ? 'warn' : '' },
    { label: 'Accounts locked now', value: s.locked, tone: s.locked ? 'warn' : '' },
    { label: 'Blocked IP addresses', value: s.blocked, tone: '' },
    { label: 'Users without 2FA', value: s.no2fa, tone: s.no2fa ? 'warn' : '' },
    { label: 'Setup not finished', value: s.pending, tone: '' },
  ];
});
</script>

<template>
  <section class="space-y-4" aria-label="System">
    <ToastOn type="error" :text="error" />
    <div v-if="data" class="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      <!-- Website health -->
      <section class="panel min-w-0">
        <div class="mb-3 flex items-center justify-between gap-2">
          <h2>Website health</h2>
          <span class="rounded-full px-2.5 py-1 text-[0.7rem] font-bold" :class="data.health.status === 'good' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'">
            <Icon :name="data.health.status === 'good' ? 'check' : 'bell'" class="mr-0.5 inline size-3" />{{ data.health.status === 'good' ? 'All good' : 'Needs attention' }}
          </span>
        </div>
        <ul v-if="data.health.problems.length" class="mb-3 space-y-1.5 text-xs">
          <li v-for="p in data.health.problems" :key="p" class="flex gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-900"><Icon name="bell" class="mt-0.5 size-3.5 shrink-0" />{{ p }}</li>
        </ul>
        <dl class="grid grid-cols-2 gap-3 text-xs">
          <div class="rounded-lg bg-[var(--adm-soft)] p-3"><dt class="text-ink-soft">Uptime (24 h)</dt><dd class="mt-1 text-xl font-bold">{{ data.health.uptime === null ? '—' : `${data.health.uptime}%` }}</dd></div>
          <div class="rounded-lg bg-[var(--adm-soft)] p-3"><dt class="text-ink-soft">Response time</dt><dd class="mt-1 text-xl font-bold">{{ data.health.avgMs ? `${data.health.avgMs} ms` : '—' }}</dd></div>
          <div class="rounded-lg bg-[var(--adm-soft)] p-3"><dt class="text-ink-soft">API running for</dt><dd class="mt-1 text-xl font-bold">{{ duration(data.health.apiUptime) }}</dd></div>
          <div class="rounded-lg bg-[var(--adm-soft)] p-3"><dt class="text-ink-soft">Server memory used</dt><dd class="mt-1 text-xl font-bold">{{ memoryUsed }}%</dd>
            <span class="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--adm-line)]"><span class="block h-full rounded-full" :class="memoryUsed > 90 ? 'bg-red-500' : 'bg-[var(--series-1)]'" :style="{ width: `${memoryUsed}%` }"></span></span></div>
        </dl>
        <p class="mt-3 text-xs text-ink-soft">
          Last check {{ data.health.lastCheck ? `${timeAgo(data.health.lastCheck.at)} (${data.health.lastCheck.ok ? 'OK' : 'failed'})` : 'not run yet' }} ·
          Last backup {{ data.health.lastBackup ? timeAgo(data.health.lastBackup.created_at) : 'never' }} ·
          Messages waiting {{ data.health.queue.queued }}, failed {{ data.health.queue.failed }} · Node {{ data.health.node }}, {{ bytes(data.health.rss) }}
        </p>
        <RouterLink to="/admin/server" class="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--adm-accent)] hover:underline">Open Server <Icon name="arrow" class="size-3.5" /></RouterLink>
      </section>

      <!-- Security -->
      <section class="panel min-w-0">
        <div class="mb-3 flex items-center justify-between"><h2>Security</h2><RouterLink to="/admin/security" class="rounded-lg bg-[var(--adm-soft)] px-3 py-1.5 text-xs font-semibold">View All</RouterLink></div>
        <dl class="grid grid-cols-3 gap-2 text-center">
          <div v-for="t in securityTiles" :key="t.label" class="rounded-lg p-2" :class="t.tone === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-[var(--adm-soft)]'">
            <dd class="text-lg font-bold tabular-nums">{{ t.value }}</dd><dt class="text-[0.65rem] leading-tight text-ink-soft">{{ t.label }}</dt>
          </div>
        </dl>
        <h3 class="mb-2 mt-4 text-xs font-semibold text-ink-soft">Latest sign-ins</h3>
        <ul class="space-y-2 text-xs">
          <li v-for="(l, i) in data.security.logins" :key="i" class="flex items-center gap-2">
            <span class="size-2 shrink-0 rounded-full" :class="l.success ? 'bg-emerald-500' : 'bg-red-500'" :aria-label="l.success ? 'Succeeded' : 'Failed'"></span>
            <span class="min-w-0 grow truncate">{{ l.email }} <span class="text-ink-soft">· {{ l.reason }}</span></span>
            <span class="shrink-0 text-ink-soft">{{ timeAgo(l.created_at) }}</span>
          </li>
          <li v-if="!data.security.logins.length" class="text-ink-soft">No sign-ins yet.</li>
        </ul>
      </section>

      <!-- Server logs -->
      <section class="panel min-w-0 lg:col-span-2 2xl:col-span-1">
        <div class="mb-3 flex items-center justify-between gap-2">
          <h2>Server logs <span v-if="data.logs.errors" class="ml-1 rounded-full bg-red-100 px-2 py-0.5 text-[0.65rem] font-bold text-red-700">{{ data.logs.errors }} error{{ data.logs.errors > 1 ? 's' : '' }}</span></h2>
          <RouterLink to="/admin/server" class="rounded-lg bg-[var(--adm-soft)] px-3 py-1.5 text-xs font-semibold">View All</RouterLink>
        </div>
        <ul v-if="data.logs.items.length" class="max-h-72 space-y-1.5 overflow-y-auto font-mono text-[0.68rem]">
          <li v-for="(l, i) in data.logs.items" :key="i" class="rounded-md px-2 py-1.5" :class="l.level === 'error' ? 'bg-red-50 text-red-900' : 'bg-amber-50 text-amber-900'">
            <span class="font-sans font-semibold uppercase">{{ l.level }}</span> <span class="text-ink-soft">{{ timeAgo(l.at) }}</span>
            <span class="mt-0.5 block whitespace-pre-wrap break-words line-clamp-3">{{ l.text }}</span>
          </li>
        </ul>
        <p v-else class="text-sm text-ink-soft">No warnings or errors since the API started.</p>
      </section>

      <!-- The next two weeks -->
      <section class="panel min-w-0 lg:col-span-2">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2>Calendar: the next two weeks</h2>
          <span class="flex flex-wrap gap-3 text-[0.68rem] text-ink-soft">
            <span v-for="(colour, kind) in kindColour" :key="kind" class="inline-flex items-center gap-1 capitalize"><span class="size-2 rounded-full" :style="{ background: colour }"></span>{{ kind }}</span>
          </span>
        </div>
        <ol v-if="data.calendar.length" class="grid gap-2 sm:grid-cols-2">
          <li v-for="(e, i) in data.calendar" :key="i">
            <RouterLink :to="e.to" class="flex items-center gap-3 rounded-lg border border-[var(--adm-line)] px-3 py-2 text-xs hover:bg-[var(--adm-soft)]">
              <span class="h-8 w-1 shrink-0 rounded-full" :style="{ background: kindColour[e.kind] }"></span>
              <span class="min-w-0 grow"><span class="block truncate font-semibold first-letter:uppercase">{{ e.title }}</span><span class="text-ink-soft capitalize">{{ e.kind }}{{ e.due ? ' · due' : '' }}{{ e.status === 'needs_topic' ? ' · needs a topic' : e.status === 'failed' ? ' · failed' : '' }}</span></span>
              <span class="shrink-0 text-right text-ink-soft">{{ day(e.at) }}</span>
            </RouterLink>
          </li>
        </ol>
        <p v-else class="text-sm text-ink-soft">Nothing booked, due or scheduled in the next two weeks.</p>
      </section>

      <!-- Newest notifications -->
      <section class="panel min-w-0">
        <div class="mb-3 flex items-center justify-between"><h2>Notifications <span v-if="notes.unread" class="ml-1 rounded-full bg-[var(--adm-accent)] px-2 py-0.5 text-[0.65rem] text-white">{{ notes.unread }}</span></h2><RouterLink to="/admin/notifications" class="rounded-lg bg-[var(--adm-soft)] px-3 py-1.5 text-xs font-semibold">View All</RouterLink></div>
        <ul class="space-y-2.5">
          <li v-for="n in notes.items.slice(0, 6)" :key="n.id">
            <RouterLink :to="`/admin/notifications/${n.id}`" class="flex items-center gap-2.5 text-xs">
              <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--adm-soft)] text-[var(--adm-accent)]"><Icon :name="n.icon" class="size-3.5" /></span>
              <span class="min-w-0 grow truncate" :class="!n.read && 'font-semibold'">{{ n.title }}</span>
              <span class="shrink-0 text-ink-soft">{{ timeAgo(n.created_at) }}</span>
            </RouterLink>
          </li>
          <li v-if="!notes.items.length" class="text-sm text-ink-soft">No notifications yet.</li>
        </ul>
      </section>
    </div>
    <p v-else-if="!error" class="panel text-sm text-ink-soft" role="status">Loading the system panels…</p>
  </section>
</template>
