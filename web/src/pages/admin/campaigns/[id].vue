<script setup>const id = useRoute().params.id;
const isNew = id === 'new';
const tag = (name) => `{{${name}}}`; // literal merge tag text for help messages
const form = reactive({ name: '', channel: 'email', subject: '', preheader: '', header_image: '', body: '', cta_label: '', cta_url: '', wa_text: '', wa_template: '', wa_language: 'en', audience: { lists: [], tags: [], all: false } });
const campaign = ref(null);
const lists = ref([]);
const templates = ref([]);
const tagOptions = ref([]);
const error = ref('');
const errors = ref({});
const notice = ref('');
const busy = ref(false);
const total = ref(null);
const preview = ref(null);
const testTo = ref('');
const when = ref('');
const recipients = ref([]);
const editable = computed(() => isNew || ['draft', 'scheduled', 'paused'].includes(campaign.value?.status));

async function load() {
  try {
    lists.value = await adminFetch('/api/admin/marketing/lists');
    templates.value = await adminFetch('/api/admin/content/templates');
    tagOptions.value = (await adminFetch('/api/admin/marketing/contacts')).tags;
    if (!isNew) {
      campaign.value = await adminFetch(`/api/admin/marketing/campaigns/${id}`);
      Object.assign(form, campaign.value, { audience: { lists: [], tags: [], all: false, ...(campaign.value.audience || {}) } });
      if (campaign.value.status !== 'draft') recipients.value = await adminFetch(`/api/admin/marketing/campaigns/${id}/recipients`);
      when.value = campaign.value.scheduled_at ? toEatInput(campaign.value.scheduled_at) : '';
    }
    await count();
  } catch (e) { error.value = errorText(e); }
}
onMounted(load);
let timer;
watch(() => [form.audience, form.channel], () => { clearTimeout(timer); timer = setTimeout(count, 300); }, { deep: true });
async function count() {
  total.value = (await adminFetch('/api/admin/marketing/campaigns/audience-count', { method: 'POST', body: { audience: form.audience, channel: form.channel } })).total;
}

async function save({ quiet = false } = {}) {
  busy.value = true; error.value = ''; errors.value = {};
  try {
    if (isNew) {
      const out = await adminFetch('/api/admin/marketing/campaigns', { method: 'POST', body: form });
      await navigateTo(`/admin/campaigns/${out.id}`);
      return false;
    }
    await adminFetch(`/api/admin/marketing/campaigns/${id}`, { method: 'PUT', body: form });
    if (!quiet) notice.value = 'Saved';
    return true;
  } catch (e) { errors.value = e.data?.fields || {}; error.value = errorText(e); return false; } finally { busy.value = false; }
}
async function act(path, body, message) {
  error.value = ''; notice.value = '';
  if (editable.value && !(await save({ quiet: true }))) return;
  try {
    await adminFetch(`/api/admin/marketing/campaigns/${id}/${path}`, { method: 'POST', body });
    notice.value = message;
    await load();
  } catch (e) { error.value = errorText(e); }
}
const sendNow = () => window.confirm(`Send to ${total.value} ${form.channel === 'email' ? 'subscribed contacts' : 'contacts with WhatsApp consent'} now? This cannot be undone.`) && act('send', {}, 'Sending started. Emails go out in batches every minute.');
const schedule = () => act('schedule', { at: fromEatInput(when.value) }, 'Scheduled');
const sendTest = () => act('test', { to: testTo.value }, `Test sent to ${testTo.value}`);
async function showPreview() {
  if (editable.value && !(await save({ quiet: true }))) return;
  preview.value = await adminFetch(`/api/admin/marketing/campaigns/${id}/preview`);
}
async function remove() {
  if (!window.confirm('Delete this campaign?')) return;
  await adminFetch(`/api/admin/marketing/campaigns/${id}`, { method: 'DELETE' }).then(() => navigateTo('/admin/campaigns')).catch((e) => { error.value = errorText(e); });
}
async function duplicate() {
  const out = await adminFetch(`/api/admin/marketing/campaigns/${id}/duplicate`, { method: 'POST' });
  await navigateTo(`/admin/campaigns/${out.id}`);
}
function useTemplate(event) {
  const t = templates.value.find((x) => String(x.id) === event.target.value);
  if (!t) return;
  Object.assign(form, { channel: t.channel, subject: t.subject || '', preheader: t.preheader || '', header_image: t.header_image || '', body: t.body || '', cta_label: t.cta_label || '', cta_url: t.cta_url || '', wa_text: t.wa_text || '' });
  event.target.value = '';
}
function applyAi(out) {
  if (form.channel === 'whatsapp') { if (out.text) form.wa_text = out.text; return; }
  if (out.subject) form.subject = out.subject;
  if (out.preheader) form.preheader = out.preheader;
  if (out.body) form.body = out.body;
}
const subjects = ref([]);
const applySubjects = (out) => { subjects.value = out.subjects || []; };
const toggle = (list, value) => { const i = list.indexOf(value); if (i >= 0) list.splice(i, 1); else list.push(value); };
const pct = (k) => (campaign.value?.stats.sent ? Math.round((campaign.value.stats[k] / campaign.value.stats.sent) * 100) : 0);
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #back><RouterLink to="/admin/campaigns" class="link mb-1 !text-xs">&larr; All campaigns</RouterLink></template>
      <template #title>{{ isNew ? 'New campaign' : form.name }} <span v-if="campaign" class="badge align-middle">{{ campaign.status }}</span></template>
      <div v-if="!isNew" class="flex gap-2"><button type="button" class="btn-line" @click="duplicate"><Icon name="copy" class="size-4" />Duplicate</button><button type="button" class="btn-line" @click="remove"><Icon name="trash" class="size-4" />Delete</button></div>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <ToastOn type="success" :text="notice" />

    <section v-if="campaign && campaign.status !== 'draft'" class="panel">
      <h2 class="mb-3">Results</h2>
      <dl class="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div><dt class="text-sm text-ink-soft">Recipients</dt><dd class="text-2xl font-extrabold">{{ campaign.stats.total }}</dd></div>
        <div><dt class="text-sm text-ink-soft">Sent</dt><dd class="text-2xl font-extrabold">{{ campaign.stats.sent }}</dd></div>
        <div v-if="form.channel === 'email'"><dt class="text-sm text-ink-soft">Opened</dt><dd class="text-2xl font-extrabold">{{ pct('opened') }}%</dd></div>
        <div v-if="form.channel === 'email'"><dt class="text-sm text-ink-soft">Clicked</dt><dd class="text-2xl font-extrabold">{{ pct('clicked') }}%</dd></div>
        <div><dt class="text-sm text-ink-soft">Failed / skipped</dt><dd class="text-2xl font-extrabold">{{ campaign.stats.failed }} / {{ campaign.stats.skipped }}</dd></div>
      </dl>
      <p v-if="form.channel === 'email'" class="mt-2 text-xs text-ink-soft">Opens are counted when an email client loads images, so they are approximate.</p>
      <div v-if="campaign.status === 'sending' || campaign.status === 'paused'" class="mt-3 flex gap-2">
        <button v-if="campaign.status === 'sending'" type="button" class="btn-line" @click="act('pause', {}, 'Paused')"><Icon name="close" class="size-4" />Pause</button>
        <button v-else type="button" class="btn-dark" @click="act('resume', {}, 'Resumed')">Resume</button>
      </div>
      <div class="mt-4 max-h-72 overflow-auto"><table class="table"><thead><tr><th>Contact</th><th>Status</th><th>Opened</th><th>Clicked</th><th>Note</th></tr></thead>
        <tbody><tr v-for="(r, i) in recipients" :key="i"><td>{{ r.name || r.email || r.phone }}</td><td>{{ r.status }}</td><td>{{ r.open_count || '—' }}</td><td>{{ r.click_count || '—' }}</td><td>{{ r.error }}</td></tr></tbody></table></div>
    </section>

    <form class="space-y-5" @submit.prevent="save()">
      <fieldset :disabled="!editable" class="space-y-5">
        <section class="panel grid gap-3 sm:grid-cols-2">
          <FormField v-model="form.name" label="Campaign name (only you see this)" :error="errors.name" />
          <label><span class="label">Channel</span><select v-model="form.channel" class="input" :disabled="!isNew"><option value="email">Email</option><option value="whatsapp">WhatsApp</option></select></label>
          <label v-if="templates.length" class="sm:col-span-2"><span class="label">Start from a template</span>
            <select class="input" @change="useTemplate"><option value="">Choose…</option><option v-for="t in templates.filter((x) => x.channel === form.channel)" :key="t.id" :value="t.id">{{ t.name }}</option></select></label>
        </section>

        <section class="panel space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3"><h2>Content</h2><AiAssist :kind="form.channel === 'email' ? 'email' : 'whatsapp'" @result="applyAi" /></div>
          <template v-if="form.channel === 'email'">
            <FormField v-model="form.subject" label="Subject" :error="errors.subject" />
            <div class="flex flex-wrap items-center gap-3"><AiAssist kind="subject" placeholder="What is the email about?" @result="applySubjects" />
              <button v-for="s in subjects" :key="s" type="button" class="badge bg-brand-50 normal-case" @click="form.subject = s">{{ s }}</button></div>
            <FormField v-model="form.preheader" label="Preview text (shown after the subject in the inbox)" optional />
            <ImagePicker v-model="form.header_image" label="Header image (optional)" />
            <div><span class="label">Message</span><RichEditor v-model="form.body" /><p class="mt-1 text-xs text-ink-soft">Use {{ tag('first_name') }}, {{ tag('name') }}, {{ tag('company') }} to personalise. An unsubscribe link and your address are added automatically.</p></div>
            <div class="grid gap-3 sm:grid-cols-2"><FormField v-model="form.cta_label" label="Button text" optional /><FormField v-model="form.cta_url" label="Button link" optional :error="errors.cta_url" placeholder="/get-a-quote or https://…" /></div>
          </template>
          <template v-else>
            <FormField v-model="form.wa_text" label="Message" as="textarea" rows="6" />
            <p class="text-xs text-ink-soft">Without a template name, WhatsApp only delivers messages to people who wrote to you in the last 24 hours. To reach everyone, create a template in Meta Business Manager, wait for approval, then enter its name below. With a template, each line above fills {{ tag('1') }}, {{ tag('2') }}… in order.</p>
            <div class="grid gap-3 sm:grid-cols-2"><FormField v-model="form.wa_template" label="Approved template name" optional /><FormField v-model="form.wa_language" label="Template language code" optional /></div>
          </template>
        </section>

        <section class="panel space-y-3">
          <h2>Audience</h2>
          <label class="flex gap-2 text-sm"><input v-model="form.audience.all" type="checkbox"> Everyone eligible ({{ form.channel === 'email' ? 'all subscribed contacts' : 'all contacts with WhatsApp consent' }})</label>
          <fieldset v-if="!form.audience.all"><legend class="label">Lists</legend>
            <label v-for="l in lists" :key="l.id" class="mr-4 inline-flex gap-2 text-sm"><input type="checkbox" :checked="form.audience.lists.includes(l.id)" @change="toggle(form.audience.lists, l.id)"> {{ l.name }} ({{ l.total }})</label>
            <p v-if="!lists.length" class="text-sm text-ink-soft">No lists yet.</p></fieldset>
          <fieldset v-if="!form.audience.all"><legend class="label">Tags</legend>
            <label v-for="t in tagOptions" :key="t" class="mr-4 inline-flex gap-2 text-sm"><input type="checkbox" :checked="form.audience.tags.includes(t)" @change="toggle(form.audience.tags, t)"> {{ t }}</label></fieldset>
          <p class="rounded bg-mist p-3 text-sm"><strong>{{ total ?? '…' }}</strong> {{ form.channel === 'email' ? 'subscribed contacts' : 'contacts with WhatsApp consent' }} will receive this. People who unsubscribed or never agreed are never included.</p>
        </section>
      </fieldset>

      <div v-if="editable" class="flex flex-wrap gap-3">
        <button class="btn-dark" :disabled="busy"><Icon name="save" class="size-4" />Save draft</button>
        <button v-if="!isNew && form.channel === 'email'" type="button" class="btn-line" @click="showPreview">Preview</button>
      </div>
    </form>

    <section v-if="!isNew && editable" class="panel space-y-4">
      <h2>Send</h2>
      <div v-if="form.channel === 'email'" class="flex flex-wrap items-end gap-3"><FormField v-model="testTo" label="Send a test to" type="email" class="w-72" /><button type="button" class="btn-line" :disabled="!testTo" @click="sendTest"><Icon name="mail" class="size-4" />Send test</button></div>
      <div class="flex flex-wrap items-end gap-3"><label><span class="label">Schedule for (East Africa Time)</span><input v-model="when" type="datetime-local" class="input"></label><button type="button" class="btn-line" :disabled="!when" @click="schedule">Schedule</button></div>
      <button type="button" class="btn-brand" :disabled="!total" @click="sendNow"><Icon name="mail" class="size-4" />Send now to {{ total }}</button>
    </section>

    <section v-if="preview" class="panel space-y-2"><h2>Preview</h2><p class="text-sm"><strong>Subject:</strong> {{ preview.subject }}</p>
      <iframe :srcdoc="preview.html" title="Email preview" class="h-[36rem] w-full rounded border border-line bg-white" sandbox="" /></section>
  </div>
</template>
