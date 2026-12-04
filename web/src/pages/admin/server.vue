<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/server/overview');
const logs = ref([]);
const error = ref('');
const notice = ref('');
const password = ref('');
const confirming = ref(''); // action waiting for a password
const busy = ref('');

async function loadLogs() { logs.value = await adminFetch('/api/admin/server/logs').catch(() => []); }
onMounted(loadLogs);
let timer;
onMounted(() => { timer = setInterval(() => { load(); loadLogs(); }, 20000); });
onBeforeUnmount(() => clearInterval(timer));

const bytes = (n) => { if (!n) return '0 B'; const u = ['B', 'KB', 'MB', 'GB', 'TB']; const i = Math.min(4, Math.floor(Math.log(n) / Math.log(1024))); return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`; };
const span = (s) => { const d = Math.floor(s / 86400); const h = Math.floor((s % 86400) / 3600); const m = Math.floor((s % 3600) / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`; };
const pct = (a, b) => (b ? Math.round(((b - a) / b) * 100) : 0);

async function act(key, path, body, message, method = 'POST') {
  busy.value = key; error.value = ''; notice.value = '';
  try { await adminFetch(`/api/admin/server/${path}`, { method, body }); notice.value = message; await load(); await loadLogs(); } catch (e) { error.value = errorText(e); } finally { busy.value = ''; }
}
async function confirmed() {
  const [kind, unit] = confirming.value.split(':');
  const path = kind === 'api' ? 'restart-api' : `services/${unit}/restart`;
  await act(confirming.value, path, { password: password.value }, kind === 'api' ? 'Restarting. This page reconnects in a few seconds.' : `${unit} restarted`);
  password.value = ''; confirming.value = '';
}
const tone = (ok) => (ok ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800');
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Server</template>
      <template #about>Health of the server the website runs on. It refreshes every 20 seconds. Only fixed checks and a short list of safe actions are available here; there is no command line.</template>
      <button type="button" class="btn-line" @click="load(); loadLogs()"><Icon name="refresh" class="size-4" />Refresh</button>
    </DashHero>
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />

    <template v-if="data">
      <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Status">
        <div class="panel"><p class="text-sm text-ink-soft">Website</p><p class="mt-1"><span class="badge" :class="tone(data.web.ok)">{{ data.web.ok ? 'Online' : 'Not reachable' }}</span></p><p class="mt-2 text-xs text-ink-soft">{{ data.web.url }} · {{ data.web.ms }} ms</p></div>
        <div class="panel"><p class="text-sm text-ink-soft">API</p><p class="mt-1"><span class="badge" :class="tone(true)">Running</span></p><p class="mt-2 text-xs text-ink-soft">{{ data.process.env }} · up {{ span(data.process.uptime) }} · Node {{ data.process.node }}</p></div>
        <div class="panel"><p class="text-sm text-ink-soft">Database</p><p class="mt-1"><span class="badge" :class="tone(true)">Connected</span></p><p class="mt-2 text-xs text-ink-soft">MySQL {{ data.db.version }} · up {{ span(data.db.uptime) }} · {{ data.db.connections }} connections</p></div>
        <div class="panel"><p class="text-sm text-ink-soft">Last backup</p><p class="mt-1"><span class="badge" :class="tone(data.lastBackup && data.lastBackup.status !== 'failed')">{{ data.lastBackup ? dateTime(data.lastBackup.created_at) : 'None yet' }}</span></p><p class="mt-2 text-xs text-ink-soft">Backups use {{ bytes(data.storage.backups) }}</p></div>
      </section>

      <section class="grid gap-4 lg:grid-cols-2">
        <div class="panel space-y-3"><h2>Machine</h2>
          <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt class="text-ink-soft">Host</dt><dd>{{ data.host.hostname }}</dd><dt class="text-ink-soft">System</dt><dd>{{ data.host.platform }} ({{ data.host.arch }})</dd>
            <dt class="text-ink-soft">Machine up for</dt><dd>{{ span(data.host.uptime) }}</dd><dt class="text-ink-soft">Load (1, 5, 15 min)</dt><dd>{{ data.host.load.map((n) => n.toFixed(2)).join(' / ') }} on {{ data.host.cpus }} CPUs</dd>
          </dl>
          <div><p class="text-sm font-semibold">Memory: {{ bytes(data.host.memTotal - data.host.memFree) }} of {{ bytes(data.host.memTotal) }} used</p>
            <div class="mt-1 h-2 overflow-hidden rounded bg-line" role="img" :aria-label="`${pct(data.host.memFree, data.host.memTotal)}% memory used`"><div class="h-full" :class="pct(data.host.memFree, data.host.memTotal) > 90 ? 'bg-red-600' : 'bg-brand-500'" :style="{ width: `${pct(data.host.memFree, data.host.memTotal)}%` }" /></div></div>
          <div v-for="d in data.disks" :key="d.label"><p class="text-sm font-semibold">{{ d.label }} disk: {{ bytes(d.total - d.free) }} of {{ bytes(d.total) }} used ({{ bytes(d.free) }} free)</p>
            <div class="mt-1 h-2 overflow-hidden rounded bg-line"><div class="h-full" :class="pct(d.free, d.total) > 85 ? 'bg-red-600' : 'bg-brand-500'" :style="{ width: `${pct(d.free, d.total)}%` }" /></div></div>
          <p class="text-xs text-ink-soft">Uploads {{ bytes(data.storage.uploads) }} · private files {{ bytes(data.storage.private) }} · API memory {{ bytes(data.process.rss) }}</p>
        </div>

        <div class="panel space-y-3"><h2>Background jobs</h2>
          <table class="table"><thead><tr><th>Job</th><th>Last run</th><th>Result</th></tr></thead>
            <tbody><tr v-for="(j, name) in data.jobs" :key="name"><td class="capitalize">{{ name }}</td><td>{{ dateTime(j.lastRun) }}</td><td><span class="badge" :class="tone(!j.error)">{{ j.error ? 'Error' : 'OK' }}</span><span v-if="j.error" class="block text-xs text-red-700">{{ j.error }}</span></td></tr>
              <tr v-if="!Object.keys(data.jobs).length"><td colspan="3" class="text-ink-soft">Jobs have not run yet.</td></tr></tbody></table>
          <p class="text-xs text-ink-soft">Queued messages: {{ data.queue.queued }} · failed messages: {{ data.queue.failed }} · campaigns sending: {{ data.queue.sending }} · automation runs active: {{ data.queue.runs }} · blog items needing attention: {{ data.queue.blog_failed }}</p>
        </div>
      </section>

      <section class="panel space-y-3">
        <h2>Database</h2>
        <p class="text-sm text-ink-soft">{{ bytes(data.db.bytes) }} in total. Largest tables:</p>
        <div class="overflow-x-auto"><table class="table"><thead><tr><th>Table</th><th>Rows (approx.)</th><th>Size</th></tr></thead><tbody><tr v-for="t in data.db.tables" :key="t.name"><td>{{ t.name }}</td><td>{{ t.rows }}</td><td>{{ bytes(t.bytes) }}</td></tr></tbody></table></div>
      </section>

      <section class="panel space-y-4">
        <h2>Actions</h2>
        <div class="flex flex-wrap gap-3">
          <button type="button" class="btn-dark" :disabled="busy === 'backup'" @click="act('backup', 'backup', {}, 'Backup created')">{{ busy === 'backup' ? 'Backing up…' : 'Back up now' }}</button>
          <button type="button" class="btn-line" @click="act('cache', 'cache/clear', {}, 'Settings cache cleared')">Clear settings cache</button>
          <button type="button" class="btn-line" @click="act('hk', 'housekeeping', {}, 'Old sessions, logs and sent messages cleaned up')">Clean up old records</button>
          <RouterLink to="/admin/menus" class="btn-line">Maintenance mode</RouterLink>
          <RouterLink to="/admin/security" class="btn-line">Security and backup files</RouterLink>
        </div>
        <div class="rounded border border-amber-300 bg-amber-50 p-4">
          <h3 class="text-base">Restart</h3>
          <p class="mt-1 text-sm text-amber-950">Restarting briefly takes the dashboard and forms offline. {{ data.canRestart ? 'The service manager on the server starts the process again automatically.' : 'Not available while running in development (set ALLOW_RESTART=1 to allow it).' }}</p>
          <div class="mt-3 flex flex-wrap gap-3">
            <button type="button" class="btn-line" :disabled="!data.canRestart" @click="confirming = 'api'">Restart the API</button>
            <button v-for="u in data.managedServices" :key="u" type="button" class="btn-line" @click="confirming = `service:${u}`">Restart {{ u }}</button>
          </div>
          <div v-if="data.services.length" class="mt-3 flex flex-wrap gap-2 text-sm"><span v-for="s in data.services" :key="s.unit" class="badge" :class="tone(s.active === 'active')">{{ s.unit }}: {{ s.active }}</span></div>
          <form v-if="confirming" class="mt-3 flex flex-wrap items-end gap-3" @submit.prevent="confirmed">
            <FormField v-model="password" label="Your password to confirm" type="password" autocomplete="current-password" class="w-64" />
            <button class="btn-dark" :disabled="!password">Confirm</button><button type="button" class="link" @click="confirming = ''">Cancel</button>
          </form>
        </div>
      </section>

      <section class="panel space-y-3">
        <div class="flex items-center justify-between"><h2>Recent errors and warnings</h2><button type="button" class="link" @click="act('logs', 'logs', undefined, 'Cleared', 'DELETE')">Clear</button></div>
        <ul v-if="logs.length" class="max-h-96 divide-y divide-line overflow-y-auto text-sm">
          <li v-for="(l, i) in logs" :key="i" class="py-2"><span class="badge mr-2" :class="l.level === 'error' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'">{{ l.level }}</span><time class="text-xs text-ink-soft">{{ dateTime(l.at) }}</time><pre class="mt-1 text-xs break-words whitespace-pre-wrap">{{ l.text }}</pre></li>
        </ul>
        <p v-else class="text-sm text-ink-soft">No errors since the API last started.</p>
      </section>
    </template>
  </div>
</template>
