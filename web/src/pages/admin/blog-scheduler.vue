<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/blog/plan');
// The schedule (days, times, how many months) is the admin's setting: editors see it but cannot change it.
const user = useAdminUser();
const isAdmin = computed(() => user.value?.role === 'admin');
const form = reactive({ enabled: true, mode: 'auto', startDate: '', months: 12, weeks: [1, 3], days: [1, 4], hour: 9, leadDays: 3 });
const current = ref(null); // the plan row being edited
const error = ref('');
const notice = ref('');
const busy = ref('');
const filter = ref('upcoming');

watch(data, (d) => { if (d) Object.assign(form, d.schedule); }, { immediate: true });
const toggle = (list, v) => { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else list.push(v); list.sort(); };
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [7, 'Sun']];
const LABEL = { planned: 'Planned', generating: 'Writing…', ready: 'Scheduled', published: 'Published', skipped: 'Skipped', failed: 'Needs attention', needs_topic: 'Needs a topic' };
const COLOUR = { ready: 'bg-brand-100 text-brand-800', published: 'bg-green-100 text-green-800', failed: 'bg-red-100 text-red-800', needs_topic: 'bg-amber-100 text-amber-900', skipped: 'bg-slate-200' };

const rows = computed(() => (data.value?.rows || []).filter((r) => {
  if (filter.value === 'all') return true;
  if (filter.value === 'attention') return ['failed', 'needs_topic'].includes(r.status);
  if (filter.value === 'done') return ['published', 'ready'].includes(r.status);
  return !['published', 'skipped'].includes(r.status);
}));

async function run(key, label, fn) {
  busy.value = key; error.value = ''; notice.value = '';
  try { const out = await fn(); notice.value = label; await load(); return out; } catch (e) { error.value = errorText(e); } finally { busy.value = ''; }
}
const api = (path, method = 'POST', body) => adminFetch(`/api/admin/blog${path}`, { method, body });
const saveSchedule = (reschedule) => run('sched', reschedule ? 'Saved. Unposted items were given new dates.' : 'Saved', () => api('/schedule', 'PUT', { ...form, reschedule }));
const runNow = () => run('run', 'Checked for anything that is due', () => api('/run'));
const extend = () => window.confirm('Add another 12 months of empty slots (use this when the client renews)?') && run('extend', 'Added 12 months of slots. Add topics, or use "Suggest topics with AI".', () => api('/extend', 'POST', { months: 12 }));
const suggest = () => run('topics', 'Topics added to the empty slots', () => api('/topics'));

async function edit(row) {
  error.value = ''; notice.value = '';
  const full = await adminFetch(`/api/admin/blog/plan/${row.id}`).catch((e) => { error.value = errorText(e); return null; });
  if (full) current.value = { ...full, slot_local: full.slot_at ? toEatInput(full.slot_at) : '' };
}
async function saveRow() {
  const c = current.value;
  await run('row', 'Saved', () => api(`/plan/${c.id}`, 'PUT', { ...c, slot_at: c.slot_local ? fromEatInput(c.slot_local) : undefined }));
  if (!error.value) current.value = null;
}
const generate = (publishNow) => run('gen', publishNow ? 'Written and published now' : 'Written and scheduled', async () => {
  await saveRowQuiet();
  await api(`/plan/${current.value.id}/generate`, 'POST', { publishNow });
  current.value = null;
});
async function saveRowQuiet() {
  const c = current.value;
  await api(`/plan/${c.id}`, 'PUT', { ...c, slot_at: c.slot_local ? fromEatInput(c.slot_local) : undefined });
}
const skip = (row, undo = false) => run('skip', undo ? 'Restored' : 'Skipped', () => api(`/plan/${row.id}/skip`, 'POST', { undo }));
const approve = (row) => run('approve', 'Approved. The post is now scheduled to publish.', () => api(`/plan/${row.id}/approve`));
const remove = (row) => window.confirm('Delete this plan item?') && run('del', 'Deleted', () => api(`/plan/${row.id}`, 'DELETE'));
const addItem = () => { current.value = { id: 0, title: '', slug: '', category: '', tags: '', service_slug: '', description: '', outline: '', body: '', image: '', image_alt: '', slot_local: '', status: 'planned' }; };
async function saveNew() {
  const c = current.value;
  await run('row', 'Added to the plan', () => api('/plan', 'POST', { ...c }));
  if (!error.value) current.value = null;
}
const when = (v) => (v ? new Date(v).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'No date yet');
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Automated blog scheduler</template>
      <template #about>Writes, links, illustrates and schedules blog posts for you. By default two posts go out (Monday and Thursday) in the first and third week of every month for a year. A few days before each slot the system writes the article, adds internal links, the featured image and SEO fields, and schedules it. Nothing goes live early.</template>
      <div class="flex flex-wrap gap-2"><button type="button" class="btn-dark" @click="addItem"><Icon name="plus" class="size-4" />Add a post</button><button type="button" class="btn-line" :disabled="busy === 'run'" @click="runNow"><Icon name="refresh" class="size-4" />Check now</button></div>
    </DashHero>
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />

    <template v-if="data">
      <dl class="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div class="panel"><dt class="text-sm text-ink-soft">In the plan</dt><dd class="text-3xl font-extrabold">{{ data.counts.total }}</dd></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Scheduled</dt><dd class="text-3xl font-extrabold">{{ data.counts.ready }}</dd></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Published</dt><dd class="text-3xl font-extrabold">{{ data.counts.published }}</dd></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Need attention</dt><dd class="text-3xl font-extrabold" :class="data.counts.failed && 'text-red-700'">{{ data.counts.failed + data.counts.needs_topic }}</dd></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Plan runs until</dt><dd class="text-base font-bold">{{ data.endsAt ? new Date(data.endsAt).toLocaleDateString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'medium' }) : '—' }}</dd></div>
      </dl>
      <p v-if="!data.ai" class="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">AI is not set up. Posts that already have article text will still publish on time; for the rest, add a key in <RouterLink to="/admin/settings/ai" class="link">Settings &gt; AI</RouterLink> or paste the article into the item.</p>

      <form class="panel" @submit.prevent="saveSchedule(false)">
       <fieldset :disabled="!isAdmin" class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <h2 class="md:col-span-2 lg:col-span-4">Schedule</h2>
        <p v-if="!isAdmin" class="rounded-lg bg-[var(--adm-soft)] px-3 py-2 text-sm md:col-span-2 lg:col-span-4"><Icon name="shield" class="mr-1 inline size-4" />Set by the admin. You can see the schedule, but only an admin can change the days, times or how many posts are planned.</p>
        <label class="flex items-center gap-2 text-sm font-semibold"><input v-model="form.enabled" type="checkbox"> Automatic posting is on</label>
        <label><span class="label">When an article is ready</span><select v-model="form.mode" class="input"><option value="review">Send a preview to the team and wait for them to publish (recommended)</option><option value="auto">Schedule it straight away and tell the team</option></select></label>
        <label><span class="label">First month of the plan</span><input v-model="form.startDate" type="date" class="input"></label>
        <label><span class="label">Months to cover (12 = one year)</span><input v-model.number="form.months" type="number" min="1" max="36" class="input"></label>
        <fieldset><legend class="label">Weeks of the month</legend><label v-for="w in [1, 2, 3, 4]" :key="w" class="mr-3 inline-flex gap-1 text-sm"><input type="checkbox" :checked="form.weeks.includes(w)" @change="toggle(form.weeks, w)"> {{ w }}{{ ['st', 'nd', 'rd', 'th'][w - 1] }}</label></fieldset>
        <fieldset><legend class="label">Days</legend><label v-for="[n, d] in DAYS" :key="n" class="mr-3 inline-flex gap-1 text-sm"><input type="checkbox" :checked="form.days.includes(n)" @change="toggle(form.days, n)"> {{ d }}</label></fieldset>
        <label><span class="label">Time (East Africa Time, hour)</span><input v-model.number="form.hour" type="number" min="5" max="20" class="input"></label>
        <label><span class="label">Write this many days ahead</span><input v-model.number="form.leadDays" type="number" min="1" max="14" class="input"></label>
         <div v-if="isAdmin" class="flex flex-wrap gap-3 md:col-span-2 lg:col-span-4"><button class="btn-dark" :disabled="busy === 'sched'"><Icon name="save" class="size-4" />Save</button><button type="button" class="btn-line" @click="saveSchedule(true)"><Icon name="save" class="size-4" />Save and re-date unposted items</button></div>
       </fieldset>
      </form>

      <section class="panel space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2>Plan</h2>
          <div class="flex flex-wrap gap-2 text-sm">
            <button v-for="[k, l] in [['upcoming', 'Upcoming'], ['attention', 'Needs attention'], ['done', 'Scheduled and published'], ['all', 'All']]" :key="k" type="button" class="btn-line" :class="filter === k && 'bg-brand-50'" @click="filter = k">{{ l }}</button>
          </div>
        </div>
        <div class="flex flex-wrap gap-3">
          <button v-if="isAdmin" type="button" class="btn-line" :disabled="busy === 'extend'" @click="extend">Renewal: add 12 more months</button>
          <button v-if="data.counts.needs_topic" type="button" class="btn-line" :disabled="busy === 'topics'" @click="suggest">{{ busy === 'topics' ? 'Thinking…' : `Suggest topics with AI (${data.counts.needs_topic} empty)` }}</button>
        </div>
        <div class="overflow-x-auto">
          <table class="table">
            <thead><tr><th>Goes live</th><th>Post</th><th>Category</th><th>Status</th><th /></tr></thead>
            <tbody>
              <tr v-for="r in rows" :key="r.id">
                <td class="whitespace-nowrap">{{ when(r.slot_at) }}</td>
                <td><button type="button" class="link text-left" @click="edit(r)">{{ r.title || '(empty slot: add a topic)' }}</button>
                  <p v-if="r.error" class="text-xs text-red-700">{{ r.error }}</p><p v-if="r.has_body && !r.post_id" class="text-xs text-ink-soft">Article text ready</p></td>
                <td>{{ r.category || '—' }}</td>
                <td><span class="badge" :class="COLOUR[r.status]">{{ LABEL[r.status] }}</span><span v-if="r.post_status === 'draft'" class="badge ml-1 bg-amber-100">draft</span></td>
                <td class="whitespace-nowrap text-sm">
                  <RouterLink v-if="r.post_id" :to="`/admin/content/posts/${r.post_id}`" class="link mr-2">Open post</RouterLink>
                  <button v-if="r.post_status === 'draft'" type="button" class="link mr-2" @click="approve(r)">Approve</button>
                  <button v-if="r.status === 'skipped'" type="button" class="link" @click="skip(r, true)">Restore</button>
                  <button v-else-if="!r.post_id && r.status !== 'generating'" type="button" class="link" @click="skip(r)">Skip</button>
                </td>
              </tr>
              <tr v-if="!rows.length"><td colspan="5" class="text-ink-soft">Nothing in this view.</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <section v-if="current" class="panel space-y-3" aria-label="Edit plan item">
      <div class="flex items-center justify-between"><h2>{{ current.id ? 'Edit plan item' : 'New post' }}</h2><button type="button" class="link" @click="current = null">Close</button></div>
      <div class="grid gap-3 md:grid-cols-2">
        <FormField v-model="current.title" label="Title" /><FormField v-model="current.slug" label="URL slug (blank = from title)" optional :disabled="Boolean(current.post_id)" />
        <FormField v-model="current.category" label="Category" optional /><FormField v-model="current.tags" label="Tags (commas)" optional />
        <FormField v-model="current.service_slug" label="Related service (slug, for internal linking)" optional placeholder="waterproofing" />
        <label><span class="label">Goes live (East Africa Time)</span><input v-model="current.slot_local" type="datetime-local" class="input"></label>
        <FormField v-model="current.description" label="Meta description (up to 155 characters)" as="textarea" rows="2" class="md:col-span-2" />
        <FormField v-model="current.outline" label="Outline: one heading per line (guides the AI)" as="textarea" rows="5" optional />
        <div><ImagePicker v-model="current.image" label="Featured image" /><FormField v-model="current.image_alt" label="Image description (alt text)" optional class="mt-2" /></div>
        <div class="md:col-span-2"><span class="label">Article text (optional: leave empty to have AI write it)</span><RichEditor v-model="current.body" :disabled="Boolean(current.post_id)" /></div>
        <FormField v-model="current.note" label="Private note" optional class="md:col-span-2" />
      </div>
      <p v-if="current.error" class="error-text">{{ current.error }}</p>
      <div class="flex flex-wrap gap-3">
        <button v-if="!current.id" type="button" class="btn-dark" @click="saveNew"><Icon name="plus" class="size-4" />Add to plan</button>
        <template v-else>
          <button type="button" class="btn-dark" :disabled="busy === 'row'" @click="saveRow"><Icon name="save" class="size-4" />Save</button>
          <button v-if="!current.post_id" type="button" class="btn-brand" :disabled="busy === 'gen'" @click="generate(false)">{{ busy === 'gen' ? 'Writing, this can take a minute…' : 'Write and schedule now' }}</button>
          <button v-if="!current.post_id" type="button" class="btn-line" :disabled="busy === 'gen'" @click="generate(true)">Write and publish immediately</button>
          <button v-if="!current.post_id" type="button" class="btn-line" @click="remove(current); current = null"><Icon name="trash" class="size-4" />Delete</button>
        </template>
      </div>
    </section>
  </div>
</template>
