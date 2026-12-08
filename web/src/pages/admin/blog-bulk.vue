<script setup>
// Bulk blog scheduling: 1) ideas with dates, 2) look over and change them, 3) preview each article and schedule it.
const { state, chosen, load: loadEngines } = useAiEngines();
const { density } = useDensity();
const queue = useAdminData('/api/admin/studio/bulk/queue', []);
const schedule = useAdminData('/api/admin/blog/plan');
onMounted(() => loadEngines(true));

const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const plan = reactive({ start: tomorrow, months: 1, perMonth: 4, hour: 9, theme: '', titles: '', imageMode: 'design' });
const ideas = ref([]);
const busy = ref('');
const progress = ref('');
const count = computed(() => Math.min(120, plan.months * plan.perMonth));

async function work(key, job) {
  busy.value = key;
  try { await job(); } catch (e) { toast.error(errorText(e)); } finally { busy.value = ''; progress.value = ''; }
}
function preset(months) { plan.months = months; }
const suggest = () => work('ideas', async () => {
  ideas.value = await adminFetch('/api/admin/studio/bulk/ideas', { method: 'POST', silent: true, body: { ...plan, count: count.value, engine: chosen.value } });
  toast.success(`${ideas.value.length} posts planned. Check them, then add them to the schedule.`);
});
const dateInput = (iso) => toEatInput(iso);
const addAll = () => work('save', async () => {
  const items = ideas.value;
  await adminFetch('/api/admin/studio/bulk/save', { method: 'POST', body: { items, imageMode: plan.imageMode } });
  ideas.value = [];
  await queue.load();
});

// ── The queue ──
const waiting = computed(() => (queue.data.value || []).filter((r) => !r.post_id && ['planned', 'failed'].includes(r.status)));
const preview = ref(null);
const box = ref(null);
const open = (row, rewrite = false) => work(`preview-${row.id}`, async () => {
  preview.value = await adminFetch(`/api/admin/studio/bulk/${row.id}/preview`, { method: 'POST', silent: true, body: { engine: chosen.value, rewrite } });
  await queue.load();
  await nextTick();
  box.value?.scrollIntoView({ behavior: 'smooth' });
});
const scheduleOne = (row) => work(`schedule-${row.id}`, async () => {
  await adminFetch(`/api/admin/studio/bulk/${row.id}/schedule`, { method: 'POST' });
  if (preview.value?.id === row.id) preview.value = null;
  await queue.load();
});
const scheduleAll = () => work('all', async () => {
  const rows = [...waiting.value];
  let done = 0;
  for (const row of rows) {
    progress.value = `Writing ${done + 1} of ${rows.length}: ${row.title}`;
    await adminFetch(`/api/admin/studio/bulk/${row.id}/schedule`, { method: 'POST', silent: true });
    done += 1;
    await queue.load();
  }
  toast.success(`${done} articles written and scheduled`);
});
const remove = (row) => work(`remove-${row.id}`, async () => { await adminFetch(`/api/admin/blog/plan/${row.id}`, { method: 'DELETE' }); await queue.load(); });

const card = (r) => ({ title: r.title, sub: dateTime(r.slot_at), meta: [r.category, r.error].filter(Boolean), status: r.post_id ? 'confirmed' : r.status, image: r.image || '', icon: 'pencil', to: r.post_id ? `/admin/content/posts/${r.post_id}` : undefined });

// ── The automatic poster ──
const auto = computed(() => schedule.data.value?.schedule);
const user = useAdminUser();
const isAdmin = computed(() => user.value?.role === 'admin'); // only the admin changes the posting settings
const setAuto = (changes) => work('auto', async () => {
  await adminFetch('/api/admin/blog/schedule', { method: 'PUT', body: { ...auto.value, ...changes, reschedule: true } });
  await schedule.load();
});
</script>

<template>
  <div class="space-y-4">
    <DashHero>
      <template #title>Bulk blog schedule</template>
      <template #about>Plan many posts at once, preview them and schedule them. A post shows on the website only from its date.</template>
      <RouterLink to="/admin/content/posts/new" class="btn-dark"><Icon name="pencil" class="size-4" />Post a blog</RouterLink>
      <RouterLink to="/admin/blog-scheduler" class="btn-line"><Icon name="calendar" class="size-4" />Yearly scheduler</RouterLink>
    </DashHero>

    <!-- ═══════════════ 1. PLAN ═══════════════ -->
    <section class="panel space-y-4">
      <h2 class="section-title"><Icon name="spark" class="size-5" />1. Plan the posts</h2>
      <div class="flex flex-wrap items-center gap-2">
        <div class="segmented" role="group" aria-label="Period"><button v-for="[m, text] in [[1, 'One month'], [3, '3 months'], [6, '6 months'], [12, 'Whole year']]" :key="m" type="button" :class="plan.months === m && 'is-on'" :aria-pressed="plan.months === m" @click="preset(m)">{{ text }}</button></div>
        <div v-if="state.list.length > 1" class="segmented" role="group" aria-label="AI engine"><button v-for="e in state.list" :key="e.id" type="button" :class="chosen === e.id && 'is-on'" @click="chosen = e.id">{{ e.name }}</button></div>
        <p v-if="state.loaded && !state.list.length" class="text-xs text-amber-800">Add a ChatGPT or Gemini key under <RouterLink to="/admin/settings/ai" class="underline">Settings &gt; AI writing</RouterLink> for ideas and articles. You can still type your own titles.</p>
      </div>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FormField v-model="plan.start" label="Starting" type="date" :min="tomorrow" />
        <label><span class="label">Posts per month</span><select v-model.number="plan.perMonth" class="input"><option v-for="n in [1, 2, 4, 8, 10]" :key="n" :value="n">{{ n }}</option></select></label>
        <FormField v-model.number="plan.hour" label="Hour (East Africa Time)" type="number" min="5" max="20" />
        <label><span class="label">Featured images</span><select v-model="plan.imageMode" class="input"><option value="design">Design from the title</option><option value="photo">Find a free photo online</option><option value="none">I will add them</option></select></label>
      </div>
      <div class="grid gap-3 lg:grid-cols-2">
        <FormField v-model="plan.theme" label="Theme for the AI (optional)" placeholder="Rainy season, roof leaks, home renovation" />
        <FormField v-model="plan.titles" label="Or type your own titles, one per line" as="textarea" rows="3" :ai="false" />
      </div>
      <button type="button" class="btn-brand" :disabled="busy === 'ideas' || (!plan.titles.trim() && !state.list.length)" @click="suggest"><Icon name="spark" class="size-4" />{{ busy === 'ideas' ? 'Planning…' : plan.titles.trim() ? 'Give my titles dates' : `Suggest ${count} posts` }}</button>
    </section>

    <!-- ═══════════════ 2. LOOK OVER ═══════════════ -->
    <section v-if="ideas.length" class="panel space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="section-title"><Icon name="list" class="size-5" />2. Check {{ ideas.length }} posts</h2>
        <div class="flex gap-2"><button type="button" class="btn-line" @click="ideas = []"><Icon name="close" class="size-4" />Discard</button><button type="button" class="btn-brand" :disabled="busy === 'save'" @click="addAll"><Icon name="check" class="size-4" />Add all to the schedule</button></div>
      </div>
      <ul class="max-h-[32rem] space-y-2 overflow-y-auto">
        <li v-for="(idea, i) in ideas" :key="i" class="grid gap-2 rounded-lg border border-[var(--adm-line)] p-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_13rem_auto]">
          <input v-model="idea.title" class="input" :aria-label="`Title ${i + 1}`">
          <input v-model="idea.category" class="input" :aria-label="`Category ${i + 1}`">
          <input class="input" type="datetime-local" :aria-label="`Date ${i + 1}`" :value="dateInput(idea.slot_at)" @change="idea.slot_at = fromEatInput($event.target.value)">
          <button type="button" class="icon-btn" :aria-label="`Remove ${idea.title}`" @click="ideas.splice(i, 1)"><Icon name="trash" class="size-4" /></button>
        </li>
      </ul>
    </section>

    <!-- ═══════════════ PREVIEW OF ONE ARTICLE ═══════════════ -->
    <section v-if="preview" ref="box" class="panel space-y-3 !border-[var(--adm-accent)]">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="section-title"><Icon name="eye" class="size-5" />Preview: {{ preview.title }}</h2>
        <div class="flex flex-wrap gap-2">
          <button v-if="!preview.post_id" type="button" class="btn-line" :disabled="Boolean(busy)" @click="open(preview, true)"><Icon name="refresh" class="size-4" />Write again</button>
          <button v-if="!preview.post_id" type="button" class="btn-brand" :disabled="Boolean(busy)" @click="scheduleOne(preview)"><Icon name="calendar" class="size-4" />Schedule for {{ dateTime(preview.slot_at) }}</button>
          <button type="button" class="btn-line" @click="preview = null"><Icon name="close" class="size-4" />Close</button>
        </div>
      </div>
      <PagePreview :title="preview.title" :kicker="preview.category || ''" :intro="preview.description || ''" :image="preview.image || ''" :body="preview.body" byline="Pawil Ventures" />
    </section>

    <!-- ═══════════════ 3. QUEUE ═══════════════ -->
    <section class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="section-title"><Icon name="calendar" class="size-5" />3. Preview and schedule</h2>
        <button type="button" class="btn-brand" :disabled="!waiting.length || Boolean(busy)" @click="scheduleAll"><Icon name="check" class="size-4" />Write and schedule all ({{ waiting.length }})</button>
      </div>
      <p v-if="progress" role="status" class="panel text-sm">{{ progress }}…</p>
      <DashList :items="queue.data.value || []" :card="card" name="bulk" pictures empty="No bulk posts yet. Plan some above.">
        <template #actions="{ row }">
          <template v-if="!row.post_id">
            <button type="button" class="mini-btn" :disabled="Boolean(busy)" @click="open(row)"><Icon name="eye" class="size-3.5" />{{ busy === `preview-${row.id}` ? 'Writing…' : 'Preview' }}</button>
            <button type="button" class="mini-btn" :disabled="Boolean(busy)" @click="scheduleOne(row)"><Icon name="calendar" class="size-3.5" />Schedule</button>
            <button type="button" class="mini-btn" :disabled="Boolean(busy)" :aria-label="`Remove ${row.title}`" @click="remove(row)"><Icon name="trash" class="size-3.5" /></button>
          </template>
          <RouterLink v-else :to="`/admin/content/posts/${row.post_id}`" class="mini-btn"><Icon name="pencil" class="size-3.5" />Edit post</RouterLink>
        </template>
      </DashList>
    </section>

    <!-- ═══════════════ AUTOMATIC POSTING ═══════════════ -->
    <section v-if="auto" class="panel space-y-2">
      <h2 class="section-title"><Icon name="refresh" class="size-5" />Automatic posting</h2>
      <p class="text-sm text-ink-soft">While this is on, the website writes any planned post a few days before its date, adds links, a featured image and search fields, and schedules it, all year round.</p>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="btn-line" :disabled="busy === 'auto' || !isAdmin" :title="isAdmin ? undefined : 'Set by the admin'" @click="setAuto({ enabled: !auto.enabled })"><Icon :name="auto.enabled ? 'close' : 'check'" class="size-4" />{{ auto.enabled ? 'Turn automatic posting off' : 'Turn automatic posting on' }}</button>
        <button type="button" class="btn-line" :disabled="busy === 'auto' || !isAdmin" :title="isAdmin ? undefined : 'Set by the admin'" @click="setAuto({ mode: auto.mode === 'auto' ? 'review' : 'auto' })">{{ auto.mode === 'auto' ? 'Publishes on its date' : 'Waits for approval' }}</button>
        <span class="text-xs text-ink-soft"><template v-if="!isAdmin">Set by the admin. </template>Now: {{ auto.enabled ? 'on' : 'off' }}. For a full year of empty slots filled with AI topics, use the Yearly scheduler.</span>
      </div>
    </section>
  </div>
</template>
