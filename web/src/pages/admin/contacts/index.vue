<script setup>
const route = useRoute();
const filters = reactive({ q: '', status: route.query.status || '', tag: '', list: '', page: 1 });
const data = ref(null);
const lists = ref([]);
const error = ref('');
const notice = ref('');
const adding = ref(false);
const importing = ref(false);
const form = reactive({ name: '', email: '', phone: '', company: '', emailConsent: false, whatsappConsent: false, tags: '' });
const imp = reactive({ rows: [], emailConsent: false, whatsappConsent: false, listId: '', tags: '', file: '' });

async function load() {
  try {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
    data.value = await adminFetch(`/api/admin/marketing/contacts?${qs}`);
    lists.value = await adminFetch('/api/admin/marketing/lists');
    error.value = '';
  } catch (e) { error.value = errorText(e); }
}
onMounted(load);
let timer;
watch(() => [filters.q, filters.status, filters.tag, filters.list], () => { filters.page = 1; clearTimeout(timer); timer = setTimeout(load, 300); });

async function add() {
  error.value = '';
  try {
    const { id } = await adminFetch('/api/admin/marketing/contacts', { method: 'POST', body: { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) } });
    await navigateTo(`/admin/contacts/${id}`);
  } catch (e) { error.value = errorText(e); }
}

// Minimal CSV reader: handles quotes and commas. Columns are matched by header name.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  const [head, ...body] = rows;
  const keys = head.map((h) => h.trim().toLowerCase());
  const pick = (r, ...names) => { const i = keys.findIndex((k) => names.includes(k)); return i >= 0 ? (r[i] || '').trim() : ''; };
  return body.map((r) => ({ name: pick(r, 'name', 'full name'), email: pick(r, 'email', 'email address'), phone: pick(r, 'phone', 'mobile', 'phone number'), company: pick(r, 'company'), tags: pick(r, 'tags') }));
}
async function pickFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  imp.file = file.name;
  imp.rows = parseCsv(await file.text());
}
async function runImport() {
  error.value = '';
  try {
    const out = await adminFetch('/api/admin/marketing/contacts/import', { method: 'POST', body: {
      rows: imp.rows, emailConsent: imp.emailConsent, whatsappConsent: imp.whatsappConsent, source: `Import ${imp.file}`,
      listIds: imp.listId ? [Number(imp.listId)] : [], tags: imp.tags.split(',').map((t) => t.trim()).filter(Boolean),
    } });
    notice.value = `Imported: ${out.created} new, ${out.updated} updated, ${out.skipped} skipped (no valid email or phone).`;
    importing.value = false;
    imp.rows = [];
    await load();
  } catch (e) { error.value = errorText(e); }
}
async function newList() {
  const name = window.prompt('Name of the new list');
  if (!name) return;
  await adminFetch('/api/admin/marketing/lists', { method: 'POST', body: { name } }).catch((e) => { error.value = errorText(e); });
  await load();
}
const statusLabel = { none: 'Not subscribed', subscribed: 'Subscribed', unsubscribed: 'Unsubscribed', bounced: 'Bounced' };
const card = (c) => ({ title: c.name || c.email || `+${c.phone}`, sub: c.email || (c.phone ? `+${c.phone}` : ''), meta: c.tags?.length ? [c.tags.join(', ')] : [], status: c.email_status === 'none' ? 'Not subscribed' : statusLabel[c.email_status], icon: 'user', to: `/admin/contacts/${c.id}` });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Contacts <span v-if="data" class="text-base font-normal text-ink-soft">({{ data.total }})</span></template>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn-dark" @click="adding = !adding; importing = false"><Icon name="plus" class="size-4" />Add contact</button>
        <button type="button" class="btn-line" @click="importing = !importing; adding = false"><Icon name="inbox" class="size-4" />Import CSV</button>
        <button type="button" class="btn-line" @click="adminDownload('/api/admin/marketing/contacts/export.csv')"><Icon name="download" class="size-4" />Export CSV</button>
      </div>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <ToastOn type="success" :text="notice" />

    <form v-if="adding" class="panel grid gap-3 sm:grid-cols-2" @submit.prevent="add">
      <FormField v-model="form.name" label="Name" /><FormField v-model="form.company" label="Company" optional />
      <FormField v-model="form.email" label="Email" type="email" optional /><FormField v-model="form.phone" label="Phone (07… or +254…)" optional />
      <FormField v-model="form.tags" label="Tags, separated by commas" optional class="sm:col-span-2" />
      <label class="flex gap-2 text-sm sm:col-span-2"><input v-model="form.emailConsent" type="checkbox"> This person agreed to receive marketing emails</label>
      <label class="flex gap-2 text-sm sm:col-span-2"><input v-model="form.whatsappConsent" type="checkbox"> This person agreed to receive marketing WhatsApp messages</label>
      <button class="btn-dark sm:w-fit"><Icon name="save" class="size-4" />Save contact</button>
    </form>

    <section v-if="importing" class="panel space-y-3">
      <h2>Import contacts from a CSV file</h2>
      <p class="text-sm text-ink-soft">Columns: name, email, phone, company, tags (separate several tags with a semicolon). Only import people who agreed to hear from you.</p>
      <input type="file" accept=".csv,text/csv" aria-label="CSV file" @change="pickFile">
      <p v-if="imp.rows.length" class="text-sm font-semibold">{{ imp.rows.length }} rows found. First: {{ imp.rows[0].name || imp.rows[0].email || imp.rows[0].phone }}</p>
      <div class="grid gap-3 sm:grid-cols-2">
        <FormField v-model="imp.listId" label="Add everyone to a list" as="select" :options="lists.map((l) => String(l.id))" optional />
        <FormField v-model="imp.tags" label="Tags to add (commas)" optional />
      </div>
      <label class="flex gap-2 text-sm"><input v-model="imp.emailConsent" type="checkbox"> Everyone in this file agreed to receive marketing emails</label>
      <label class="flex gap-2 text-sm"><input v-model="imp.whatsappConsent" type="checkbox"> Everyone in this file agreed to receive marketing WhatsApp messages</label>
      <button type="button" class="btn-dark" :disabled="!imp.rows.length" @click="runImport"><Icon name="inbox" class="size-4" />Import {{ imp.rows.length }} contacts</button>
    </section>

    <div class="grid gap-3 sm:grid-cols-4">
      <FormField v-model="filters.q" label="Search" type="search" />
      <label><span class="label">Email status</span><select v-model="filters.status" class="input"><option value="">All</option><option v-for="(l, k) in statusLabel" :key="k" :value="k">{{ l }}</option></select></label>
      <label><span class="label">Tag</span><select v-model="filters.tag" class="input"><option value="">All</option><option v-for="t in data?.tags" :key="t" :value="t">{{ t }}</option></select></label>
      <label><span class="label">List</span><select v-model="filters.list" class="input"><option value="">All</option><option v-for="l in lists" :key="l.id" :value="l.id">{{ l.name }} ({{ l.total }})</option></select></label>
    </div>
    <button type="button" class="link" @click="newList">+ New list</button>

    <DashList :items="data?.rows || []" :card="card" name="contacts" empty="No contacts match.">
      <div class="panel overflow-x-auto">
        <table v-if="data?.rows.length" class="table">
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Email status</th><th>WhatsApp</th><th>Tags</th></tr></thead>
          <tbody>
            <tr v-for="c in data.rows" :key="c.id">
              <td><RouterLink :to="`/admin/contacts/${c.id}`" class="link">{{ c.name || c.email || `+${c.phone}` }}</RouterLink></td>
              <td>{{ c.email || '—' }}</td><td>{{ c.phone ? `+${c.phone}` : '—' }}</td>
              <td><span class="badge" :class="c.email_status === 'subscribed' ? 'bg-green-100 text-green-800' : ''">{{ statusLabel[c.email_status] }}</span></td>
              <td>{{ c.wa_opt_in ? 'Consent' : '—' }}</td>
              <td><span v-for="t in c.tags" :key="t" class="badge mr-1">{{ t }}</span></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="text-sm text-ink-soft">No contacts match.</p>
      </div>
    </DashList>
    <div v-if="data && data.pages > 1" class="flex items-center gap-3 text-sm">
      <button type="button" class="btn-line" :disabled="filters.page <= 1" @click="filters.page--; load()">Previous</button>
      <span>Page {{ data.page }} of {{ data.pages }}</span>
      <button type="button" class="btn-line" :disabled="filters.page >= data.pages" @click="filters.page++; load()">Next</button>
    </div>
  </div>
</template>
