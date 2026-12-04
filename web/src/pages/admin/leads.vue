<script setup>
const route = useRoute();
const filters = reactive({ stage: route.query.stage || '', type: '', q: route.query.q || '' });
const query = () => new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
const { data: leads, error, load } = useAdminData(() => `/api/admin/leads?${query()}`, []);
watch(() => [filters.stage, filters.type], load);

const lead = ref(null);
const note = ref('');
const followUp = ref('');
async function show(id) {
  try {
    lead.value = await adminFetch(`/api/admin/leads/${id}`);
    followUp.value = toEatInput(lead.value.follow_up_at);
  } catch (e) { error.value = errorText(e); }
}
async function change(body) {
  try {
    await adminFetch(`/api/admin/leads/${lead.value.id}`, { method: 'PATCH', body });
    await Promise.all([show(lead.value.id), load()]);
  } catch (e) { error.value = errorText(e); }
}
async function addNote() {
  await adminFetch(`/api/admin/leads/${lead.value.id}/notes`, { method: 'POST', body: { note: note.value } });
  note.value = '';
  await show(lead.value.id);
}
const download = adminDownload;
onMounted(() => { if (route.query.id) show(route.query.id); });
// The top search bar can change the address while this page is already open.
watch(() => route.query.q, (q) => { filters.q = q || ''; load(); });
watch(() => route.query.id, (id) => { if (id) show(id); });
// How an enquiry looks as a card.
const card = (l) => ({ title: l.name, sub: l.service || l.type, meta: [l.ref, dateTime(l.created_at)], status: l.stage, icon: 'inbox', open: () => { show(l.id); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Leads</template>
      <button type="button" class="btn-dark" @click="download(`/api/admin/leads/export.xlsx?${query()}`)"><Icon name="download" class="size-4" />Export to Excel</button>
    </DashHero>
    <form class="panel grid gap-3 sm:grid-cols-3" @submit.prevent="load">
      <FormField v-model="filters.stage" label="Stage" as="select" :options="['new', 'contacted', 'quoted', 'won', 'lost']" />
      <FormField v-model="filters.type" label="Type" as="select" :options="['quote', 'contact', 'callback', 'booking', 'estimate', 'profile']" />
      <FormField v-model="filters.q" label="Search (press Enter)" type="search" placeholder="Name, phone, email or reference" />
    </form>
    <ToastOn type="error" :text="error" />

    <section v-if="lead" class="panel space-y-4" aria-label="Lead details">
      <div class="flex justify-between gap-3"><h2 class="text-lg">{{ lead.name }} · {{ lead.ref }}</h2><button type="button" class="link" @click="lead = null">Close</button></div>
      <dl class="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div v-for="[k, v] in [['Phone', lead.phone && `+${lead.phone}`], ['Email', lead.email], ['Type', lead.type], ['Service', lead.service], ['Location', lead.location], ['Budget', lead.budget], ['Source', lead.source], ['Page', lead.page], ['Device', lead.device], ['Received', dateTime(lead.created_at)]]" :key="k"><dt class="inline font-bold">{{ k }}: </dt><dd class="inline break-all">{{ v || '—' }}</dd></div>
      </dl>
      <p v-if="lead.message" class="rounded-xl bg-mist p-3 text-sm whitespace-pre-line">{{ lead.message }}</p>
      <p v-if="lead.details && Object.keys(lead.details).length" class="text-sm"><span v-for="(v, k) in lead.details" :key="k" class="badge mr-2 mb-1 normal-case">{{ k }}: {{ v }}</span></p>
      <div class="flex flex-wrap gap-2">
        <a v-if="lead.phone" class="btn-line" :href="whatsappLink(lead.phone, `Hello ${lead.name}, this is Pawil Ventures about your enquiry ${lead.ref}.`)" target="_blank" rel="noopener">WhatsApp</a>
        <a v-if="lead.phone" class="btn-line" :href="`tel:+${lead.phone}`">Call</a>
        <button v-if="lead.attachment" type="button" class="btn-line" @click="download(`/api/admin/leads/${lead.id}/attachment`)"><Icon name="download" class="size-4" />Download attachment</button>
      </div>
      <div class="grid gap-3 sm:grid-cols-3">
        <FormField label="Stage" as="select" :options="['new', 'contacted', 'quoted', 'won', 'lost']" :model-value="lead.stage" @update:model-value="change({ stage: $event })" />
        <div>
          <label class="label" for="owner">Owner</label>
          <select id="owner" class="input" :value="lead.assigned_to || ''" @change="change({ assigned_to: $event.target.value })">
            <option value="">Unassigned</option><option v-for="s in lead.staff" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
        <div><FormField v-model="followUp" label="Follow-up reminder (EAT)" type="datetime-local" /><button type="button" class="link mt-1" @click="change({ follow_up_at: fromEatInput(followUp) })">Save reminder</button></div>
      </div>
      <form @submit.prevent="addNote"><FormField v-model="note" label="Add a note" as="textarea" required /><button class="btn-dark mt-2"><Icon name="save" class="size-4" />Save note</button></form>
      <ul class="space-y-2 text-sm"><li v-for="n in lead.notes" :key="n.id" class="rounded-xl bg-mist p-3"><p class="whitespace-pre-line">{{ n.note }}</p><p class="mt-1 text-xs text-ink-soft">{{ n.user }} · {{ dateTime(n.created_at) }}</p></li></ul>
      <AdminList title="Alerts and messages" :rows="lead.messages" :columns="[['channel', 'Channel'], ['recipient', 'To'], ['status', 'Status'], ['error', 'Detail'], ['created_at', 'Created', dateTime]]" />
    </section>

    <DashList :items="leads || []" :card="card" name="leads" empty="No enquiries match.">
      <div class="panel overflow-x-auto">
        <table class="table">
          <thead><tr><th>Ref</th><th>Name</th><th>Type</th><th>Service</th><th>Stage</th><th>Source</th><th>Received</th></tr></thead>
          <tbody>
            <tr v-for="l in leads" :key="l.id">
              <td><button type="button" class="link" @click="show(l.id)">{{ l.ref }}</button></td>
              <td>{{ l.name }}</td><td class="capitalize">{{ l.type }}</td><td>{{ l.service || '—' }}</td>
              <td><span class="badge">{{ l.stage }}</span></td><td>{{ l.source }}</td><td>{{ dateTime(l.created_at) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!leads?.length" class="py-4 text-sm text-ink-soft">No enquiries match.</p>
      </div>
    </DashList>
  </div>
</template>
