<script setup>
const id = useRoute().params.id;
const isNew = id === 'new';
const form = reactive({ name: '', description: '', trigger_type: 'subscribed', trigger_value: '', steps: [], status: 'draft' });
const meta = ref({ triggers: {} });
const lists = ref([]);
const runs = ref([]);
const error = ref('');
const errors = ref({});
const notice = ref('');

const LABELS = { wait: 'Wait', send_email: 'Send an email', send_whatsapp: 'Send a WhatsApp message', add_tag: 'Add a tag', remove_tag: 'Remove a tag', add_to_list: 'Add to a list', notify_team: 'Alert our team' };
const blank = (type) => ({ type, minutes: 60, subject: '', body: '', cta_label: '', cta_url: '', text: '', template: '', language: 'en', tag: '', listId: '', transactional: false });

async function load() {
  try {
    meta.value = await adminFetch('/api/admin/marketing/automations/meta');
    lists.value = await adminFetch('/api/admin/marketing/lists');
    if (!isNew) {
      const a = await adminFetch(`/api/admin/marketing/automations/${id}`);
      Object.assign(form, { name: a.name, description: a.description || '', trigger_type: a.trigger_type, trigger_value: a.trigger_value || '', status: a.status, steps: a.steps.map((s) => ({ ...blank(s.type), ...s })) });
      runs.value = a.runs;
    }
  } catch (e) { error.value = errorText(e); }
}
onMounted(load);

async function save() {
  error.value = ''; notice.value = ''; errors.value = {};
  try {
    if (isNew) {
      const out = await adminFetch('/api/admin/marketing/automations', { method: 'POST', body: form });
      return await navigateTo(`/admin/automations/${out.id}`);
    }
    await adminFetch(`/api/admin/marketing/automations/${id}`, { method: 'PUT', body: form });
    notice.value = 'Saved';
    await load();
  } catch (e) { errors.value = e.data?.fields || {}; error.value = errorText(e); }
}
async function setStatus(status) {
  error.value = ''; notice.value = '';
  try {
    await save();
    await adminFetch(`/api/admin/marketing/automations/${id}/status`, { method: 'POST', body: { status } });
    form.status = status;
    notice.value = status === 'active' ? 'The automation is on' : 'The automation is paused';
  } catch (e) { error.value = errorText(e); }
}
async function remove() {
  if (!window.confirm('Delete this automation and its history?')) return;
  await adminFetch(`/api/admin/marketing/automations/${id}`, { method: 'DELETE' });
  await navigateTo('/admin/automations');
}
const move = (i, d) => { const j = i + d; if (j < 0 || j >= form.steps.length) return; [form.steps[i], form.steps[j]] = [form.steps[j], form.steps[i]]; };
const unit = (s) => (s.minutes % 1440 === 0 && s.minutes ? `${s.minutes / 1440} day(s)` : s.minutes % 60 === 0 && s.minutes ? `${s.minutes / 60} hour(s)` : `${s.minutes} minute(s)`);
function aiFor(step, out) {
  if (step.type === 'send_email') { if (out.subject) step.subject = out.subject; if (out.body) step.body = out.body; } else if (out.text) step.text = out.text;
}
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #back><RouterLink to="/admin/automations" class="link mb-1 !text-xs">&larr; All automations</RouterLink></template>
      <template #title>{{ isNew ? 'New automation' : form.name }} <span v-if="!isNew" class="badge align-middle">{{ form.status }}</span></template>
      <div v-if="!isNew" class="flex gap-2">
        <button v-if="form.status !== 'active'" type="button" class="btn-brand" @click="setStatus('active')"><Icon name="check" class="size-4" />Turn on</button>
        <button v-else type="button" class="btn-line" @click="setStatus('paused')"><Icon name="close" class="size-4" />Pause</button>
        <button type="button" class="btn-line" @click="remove"><Icon name="trash" class="size-4" />Delete</button>
      </div>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <ToastOn type="success" :text="notice" />

    <form class="space-y-5" @submit.prevent="save">
      <section class="panel grid gap-3 sm:grid-cols-2">
        <FormField v-model="form.name" label="Name" :error="errors.name" /><FormField v-model="form.description" label="What it does" optional />
        <label><span class="label">Starts when</span>
          <select v-model="form.trigger_type" class="input"><option v-for="(label, key) in meta.triggers" :key="key" :value="key">{{ label }}</option></select></label>
        <FormField v-if="form.trigger_type === 'tag_added' || form.trigger_type === 'list_joined'" v-model="form.trigger_value" :label="form.trigger_type === 'tag_added' ? 'Tag name' : 'List ID'" :placeholder="form.trigger_type === 'list_joined' ? lists.map((l) => `${l.id} = ${l.name}`).join(', ') : ''" optional />
        <p v-else class="self-end pb-3 text-xs text-ink-soft">Each person enters an automation once.</p>
      </section>

      <ol class="space-y-3">
        <li v-for="(s, i) in form.steps" :key="i" class="panel space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-base">{{ i + 1 }}. {{ LABELS[s.type] }}<span v-if="s.type === 'wait'" class="font-normal text-ink-soft"> — {{ unit(s) }}</span></h2>
            <div class="flex gap-2 text-sm"><button type="button" class="link" @click="move(i, -1)">Up</button><button type="button" class="link" @click="move(i, 1)">Down</button><button type="button" class="link" @click="form.steps.splice(i, 1)">Remove</button></div>
          </div>
          <FormField v-if="s.type === 'wait'" v-model.number="s.minutes" label="Wait (minutes: 60 = 1 hour, 1440 = 1 day)" type="number" min="0" class="max-w-xs" />
          <template v-if="s.type === 'send_email'">
            <AiAssist kind="email" @result="aiFor(s, $event)" />
            <FormField v-model="s.subject" label="Subject" /><div><span class="label">Message</span><RichEditor v-model="s.body" /></div>
            <div class="grid gap-3 sm:grid-cols-2"><FormField v-model="s.cta_label" label="Button text" optional /><FormField v-model="s.cta_url" label="Button link" optional /></div>
            <label class="flex gap-2 text-sm"><input v-model="s.transactional" type="checkbox"> This is a reply to the person's own enquiry (not marketing), so send even if they have not subscribed</label>
          </template>
          <template v-if="s.type === 'send_whatsapp'">
            <AiAssist kind="whatsapp" @result="aiFor(s, $event)" />
            <FormField v-model="s.text" label="Message (or template variables, one per line)" as="textarea" />
            <div class="grid gap-3 sm:grid-cols-2"><FormField v-model="s.template" label="Approved template name (needed outside 24 hours)" optional /><FormField v-model="s.language" label="Template language" optional /></div>
            <label class="flex gap-2 text-sm"><input v-model="s.transactional" type="checkbox"> Reply to the person's own enquiry (not marketing)</label>
          </template>
          <FormField v-if="s.type === 'add_tag' || s.type === 'remove_tag'" v-model="s.tag" label="Tag" class="max-w-xs" />
          <label v-if="s.type === 'add_to_list'" class="block max-w-xs"><span class="label">List</span><select v-model="s.listId" class="input"><option value="">Choose…</option><option v-for="l in lists" :key="l.id" :value="l.id">{{ l.name }}</option></select></label>
          <FormField v-if="s.type === 'notify_team'" v-model="s.text" label="Message to the team (you can use {{name}}, {{phone}}, {{email}})" as="textarea" />
        </li>
      </ol>
      <div class="flex flex-wrap gap-2">
        <span class="label w-full">Add a step</span>
        <button v-for="(label, type) in LABELS" :key="type" type="button" class="btn-line" @click="form.steps.push(blank(type))">+ {{ label }}</button>
      </div>
      <button class="btn-dark"><Icon name="save" class="size-4" />Save</button>
    </form>

    <section v-if="runs.length" class="panel overflow-x-auto"><h2 class="mb-3">Recent people</h2>
      <table class="table"><thead><tr><th>Contact</th><th>Status</th><th>Step</th><th>Next</th><th>Log</th></tr></thead>
        <tbody><tr v-for="(r, i) in runs" :key="i"><td>{{ r.name || r.email || r.phone }}</td><td>{{ r.status }}</td><td>{{ r.step_index }}/{{ form.steps.length }}</td><td>{{ r.status === 'active' ? dateTime(r.next_run_at) : '—' }}</td><td class="whitespace-pre-line text-xs">{{ r.log }}</td></tr></tbody></table></section>
  </div>
</template>
