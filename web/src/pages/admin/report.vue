<script setup>
const route = useRoute();
const month = ref(String(route.query.month || new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 7)));
const { data, error: loadError, load } = useAdminData(computed(() => `/api/admin/report?month=${month.value}`));
watch(month, load);
const notice = ref('');
const error = ref('');
async function email() {
  error.value = ''; notice.value = '';
  try { await adminFetch('/api/admin/report/email', { method: 'POST', body: { month: month.value } }); notice.value = 'Sent to the team alert addresses'; } catch (e) { error.value = errorText(e); }
}
const name = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleString('en-KE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const label = { quote: 'Quote requests', contact: 'Contact messages', callback: 'Callback requests', booking: 'Bookings', estimate: 'Estimator enquiries', profile: 'Company profile downloads' };
// A template cannot reach `window` by itself, so printing goes through a function.
const printReport = () => window.print();
// The full report: Google Analytics, Search Console, Microsoft Clarity and enquiries, built as a PDF by the API.
const pdfBusy = ref(false);
async function downloadPdf() {
  pdfBusy.value = true;
  try { await adminDownload(`/api/admin/report/pdf?month=${month.value}`); } finally { pdfBusy.value = false; }
}
// The same figures as a spreadsheet file.
function downloadCsv() {
  const d = data.value;
  const rows = [['Pawil Ventures website report', name(d.month)], [], ['Figure', 'Value'],
    ['Uptime %', d.uptime.percent ?? ''], ['Uptime target %', d.uptime.target], ['Enquiries', d.enquiries.total], ['Enquiries won', d.enquiries.won],
    ['Bookings', d.enquiries.bookings], ['Newsletter sign-ups', d.enquiries.newsletter], ['Visitors (28 days)', d.visitors?.visitors ?? 'not connected'],
    ['Messages sent', d.operations.messagesSent], ['Messages failed', d.operations.messagesFailed], ['Failed sign-ins', d.operations.failedLogins], ['Backups', d.operations.backups],
    [], ['Enquiries by type', 'Total'], ...d.enquiries.byType.map((r) => [label[r.type] || r.type, r.total]),
    [], ['Enquiries by source', 'Total'], ...d.enquiries.bySource.map((r) => [r.source, r.total]),
    [], ['Articles published'], ...d.content.posts.map((p) => [p]), [], ['Recommendations'], ...d.recommendations.map((r) => [r])];
  // Quoted, and never starting with a formula character, so that a spreadsheet treats every cell as text.
  const cell = (v) => { const text = String(v ?? ''); return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`; };
  saveFile(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }), `pawil-report-${d.month}.csv`);
}
</script>

<template>
  <div class="space-y-5 print:space-y-3">
    <DashHero class="print:hidden">
      <template #title>Monthly report</template>
      <div class="flex flex-wrap items-end gap-3"><label><span class="label">Month</span><input v-model="month" type="month" class="input"></label>
        <button type="button" class="btn-dark" :disabled="pdfBusy" @click="downloadPdf"><Icon name="download" class="size-4" />{{ pdfBusy ? 'Building the PDF…' : 'Download PDF report' }}</button>
        <button type="button" class="btn-line" @click="email"><Icon name="mail" class="size-4" />Email to the team</button><button type="button" class="btn-line" @click="printReport"><Icon name="file" class="size-4" />Print this page</button>
        <button type="button" class="btn-line" :disabled="!data" @click="downloadCsv"><Icon name="download" class="size-4" />Download spreadsheet</button></div>
    </DashHero>
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />

    <template v-if="data">
      <h2 class="hidden text-xl print:block">Pawil Ventures website report: {{ name(data.month) }}</h2>
      <p class="text-sm text-ink-soft">{{ name(data.month) }}. Generated {{ dateTime(data.generatedAt) }}.</p>
      <dl class="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div class="panel"><dt class="text-sm text-ink-soft">Uptime</dt><dd class="text-3xl font-extrabold" :class="data.uptime.percent !== null && data.uptime.percent < data.uptime.target && 'text-red-700'">{{ data.uptime.percent ?? '—' }}<span v-if="data.uptime.percent !== null" class="text-lg">%</span></dd><p class="text-xs text-ink-soft">target {{ data.uptime.target }}% · {{ data.uptime.checks }} checks</p></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Enquiries</dt><dd class="text-3xl font-extrabold">{{ data.enquiries.total }}</dd><p class="text-xs text-ink-soft">{{ data.enquiries.won }} won</p></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Bookings</dt><dd class="text-3xl font-extrabold">{{ data.enquiries.bookings }}</dd></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Newsletter sign-ups</dt><dd class="text-3xl font-extrabold">{{ data.enquiries.newsletter }}</dd></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Visitors (28 days)</dt><dd class="text-3xl font-extrabold">{{ data.visitors?.visitors ?? '—' }}</dd><p class="text-xs text-ink-soft">{{ data.visitors ? `as of ${dateTime(data.visitors.fetchedAt)}` : 'not connected' }}</p></div>
      </dl>

      <section class="panel"><h2 class="mb-2 text-base">Recommendations</h2><ul class="list-disc space-y-1 pl-5 text-sm"><li v-for="n in data.recommendations" :key="n">{{ n }}</li></ul></section>

      <div class="grid gap-4 lg:grid-cols-2">
        <section class="panel"><h2 class="mb-2 text-base">Enquiries by type</h2><table class="table"><tbody><tr v-for="r in data.enquiries.byType" :key="r.type"><td>{{ label[r.type] || r.type }}</td><td class="text-right font-bold">{{ r.total }}</td></tr><tr v-if="!data.enquiries.byType.length"><td class="text-ink-soft">None this month.</td></tr></tbody></table></section>
        <section class="panel"><h2 class="mb-2 text-base">Where they came from</h2><table class="table"><tbody><tr v-for="r in data.enquiries.bySource" :key="r.source"><td>{{ r.source }}</td><td class="text-right font-bold">{{ r.total }}</td></tr><tr v-if="!data.enquiries.bySource.length"><td class="text-ink-soft">None this month.</td></tr></tbody></table></section>
        <section class="panel"><h2 class="mb-2 text-base">Content</h2><p class="text-sm">{{ data.content.posts.length }} blog post(s) published<template v-if="data.content.posts.length">:</template></p><ul class="list-disc pl-5 text-sm"><li v-for="p in data.content.posts" :key="p">{{ p }}</li></ul><p class="mt-2 text-sm">{{ data.content.campaigns.length }} campaign(s) sent · {{ data.content.reviewRequests }} review request(s)</p></section>
        <section class="panel"><h2 class="mb-2 text-base">Operations</h2><ul class="space-y-1 text-sm"><li>Backups: {{ data.operations.backups }} ({{ data.operations.backupsFailed }} failed)</li><li>Messages sent: {{ data.operations.messagesSent }} · failed: {{ data.operations.messagesFailed }}</li><li>Failed sign-ins: {{ data.operations.failedLogins }}</li><li>Average response check: {{ data.uptime.averageMs }} ms</li></ul></section>
      </div>
      <section v-if="data.search?.keywords.length" class="panel"><h2 class="mb-2 text-base">Top search keywords (Search Console)</h2><ul class="grid gap-1 text-sm sm:grid-cols-2"><li v-for="k in data.search.keywords" :key="k.keys?.[0]">{{ k.keys?.[0] }} <span class="text-ink-soft">({{ k.clicks }} clicks, position {{ Math.round(k.position) }})</span></li></ul></section>
    </template>
  </div>
</template>
