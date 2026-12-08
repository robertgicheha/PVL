<script setup>
const id = useRoute().params.id;
const contact = ref(null);
const lists = ref([]);
const form = reactive({ name: '', email: '', phone: '', company: '', notes: '', tags: '', emailStatus: 'none', waOptIn: false, consentConfirmed: false, listIds: [] });
const error = ref('');
const notice = ref('');
const errors = ref({});

async function load() {
  try {
    contact.value = await adminFetch(`/api/admin/marketing/contacts/${id}`);
    lists.value = await adminFetch('/api/admin/marketing/lists');
    Object.assign(form, {
      name: contact.value.name || '', email: contact.value.email || '', phone: contact.value.phone ? `+${contact.value.phone}` : '',
      company: contact.value.company || '', notes: contact.value.notes || '', tags: (contact.value.tags || []).join(', '),
      emailStatus: contact.value.email_status, waOptIn: Boolean(contact.value.wa_opt_in), consentConfirmed: false,
      listIds: contact.value.lists.map((l) => l.id),
    });
  } catch (e) { error.value = errorText(e); }
}
onMounted(load);

async function save() {
  error.value = ''; notice.value = ''; errors.value = {};
  try {
    await adminFetch(`/api/admin/marketing/contacts/${id}`, { method: 'PUT', body: { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) } });
    notice.value = 'Saved';
    await load();
  } catch (e) { errors.value = e.data?.fields || {}; error.value = errorText(e); }
}
async function remove() {
  if (!window.confirm('Delete this contact and their history? This cannot be undone.')) return;
  await adminFetch(`/api/admin/marketing/contacts/${id}`, { method: 'DELETE' });
  await navigateTo('/admin/contacts');
}
const consentChanged = computed(() => contact.value && (form.emailStatus !== contact.value.email_status || form.waOptIn !== Boolean(contact.value.wa_opt_in)) && (form.emailStatus === 'subscribed' || form.waOptIn));

// ── Header and lists ──
const displayName = computed(() => contact.value.name || contact.value.email || `+${contact.value.phone}`);
const initials = computed(() => String(contact.value.name || contact.value.email || '#').split(/[\s@.]+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join(''));
const tab = ref('enquiries');
const tabs = computed(() => [['enquiries', `Enquiries (${contact.value.leads.length})`], ['conversations', `Conversations (${contact.value.conversations.length})`], ['activity', 'Activity']]);
const day = (value) => (value ? new Date(value).toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' }) : '—');
const timeline = computed(() => ({
  enquiries: contact.value.leads.map((l) => ({ at: l.created_at, title: l.ref, facts: [['Type', l.type], ['Stage', l.stage]], to: `/admin/leads?id=${l.id}` })),
  conversations: contact.value.conversations.map((c) => ({ at: c.last_message_at, title: c.channel === 'whatsapp' ? 'WhatsApp' : 'Website chat', facts: [['Last message', c.preview]], to: `/admin/conversations?id=${c.id}` })),
  activity: contact.value.activity.map((a) => ({ at: a.created_at, title: a.type, facts: [['What happened', a.text]] })),
}[tab.value]));
</script>

<template>
  <div v-if="contact" class="space-y-5">
    <!-- ═══════════════ BANNER AND PERSON ═══════════════ -->
    <DashHero>
      <template #avatar><span class="grid size-24 place-items-center rounded-full border-4 border-[var(--adm-surface)] bg-gradient-to-br from-[#047cac] to-[#024864] text-2xl font-bold text-white shadow">{{ initials }}</span></template>
      <template #back><RouterLink to="/admin/contacts" class="link mb-1 !text-xs">&larr; All contacts</RouterLink></template>
      <template #title>{{ displayName }}</template>
      <template #about>
        <p class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span v-if="contact.company" class="inline-flex items-center gap-1"><Icon name="building" class="size-4" />{{ contact.company }}</span>
          <span v-if="contact.email" class="inline-flex items-center gap-1 break-all"><Icon name="mail" class="size-4" />{{ contact.email }}</span>
          <span v-if="contact.phone" class="inline-flex items-center gap-1"><Icon name="phone" class="size-4" />+{{ contact.phone }}</span>
        </p>
      </template>
      <a v-if="contact.phone" class="btn-brand !min-h-10" :href="whatsappLink(contact.phone, `Hello ${contact.name || ''}, this is Pawil Ventures.`)" target="_blank" rel="noopener"><Icon name="message" class="size-4" />Send message</a>
      <a v-if="contact.email" class="btn-line !min-h-10" :href="`mailto:${contact.email}`"><Icon name="mail" class="size-4" />Email</a>
      <a v-if="contact.phone" class="btn-line !min-h-10" :href="`tel:+${contact.phone}`">Call</a>
      <template #stats>
        <dl class="grid grid-cols-2 lg:grid-cols-4">
          <div v-for="[value, label] in [[contact.leads.length, 'Enquiries'], [contact.conversations.length, 'Conversations'], [contact.lists.length, 'Lists'], [day(contact.created_at), 'Added']]" :key="label" class="flex flex-col-reverse items-center gap-1 border-[var(--adm-line)] px-3 py-5 text-center lg:border-l lg:first:border-l-0">
            <dt class="text-xs text-ink-soft">{{ label }}</dt><dd class="text-xl font-semibold tabular-nums">{{ value }}</dd>
          </div>
        </dl>
      </template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <ToastOn type="success" :text="notice" />

    <form class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]" @submit.prevent="save">
      <!-- ═══════════════ DETAILS ═══════════════ -->
      <section class="panel grid gap-3 sm:grid-cols-2">
        <h2 class="sm:col-span-2">Details</h2>
        <FormField v-model="form.name" label="Name" optional /><FormField v-model="form.company" label="Company" optional />
        <FormField v-model="form.email" label="Email" optional :error="errors.email" /><FormField v-model="form.phone" label="Phone" optional :error="errors.phone" />
        <label><span class="label">Email marketing</span>
          <select v-model="form.emailStatus" class="input"><option value="none">Not subscribed</option><option value="subscribed">Subscribed</option><option value="unsubscribed">Unsubscribed</option></select></label>
        <label class="flex items-end gap-2 pb-3 text-sm"><input v-model="form.waOptIn" type="checkbox"> Agreed to WhatsApp marketing</label>
        <label v-if="consentChanged" class="flex gap-2 rounded bg-amber-50 p-3 text-sm sm:col-span-2"><input v-model="form.consentConfirmed" type="checkbox"> I confirm this person agreed to receive these messages (recorded in their history).</label>
        <FormField v-model="form.tags" label="Tags (commas)" optional class="sm:col-span-2" />
        <fieldset class="sm:col-span-2"><legend class="label">Lists</legend>
          <label v-for="l in lists" :key="l.id" class="mr-4 inline-flex gap-2 text-sm"><input v-model="form.listIds" type="checkbox" :value="l.id"> {{ l.name }}</label>
          <span v-if="!lists.length" class="text-sm text-ink-soft">No lists yet. Create one on the Contacts page.</span></fieldset>
        <div class="flex gap-3 sm:col-span-2"><button class="btn-dark"><Icon name="save" class="size-4" />Save</button><button type="button" class="btn-line" @click="remove"><Icon name="trash" class="size-4" />Delete contact</button></div>
      </section>
      <!-- ═══════════════ NOTES ═══════════════ -->
      <section class="panel">
        <h2 class="mb-3">Notes</h2>
        <textarea v-model="form.notes" rows="10" class="input !bg-[var(--adm-soft)]" aria-label="Private notes" placeholder="Private notes about this person" />
        <button class="btn-dark mt-3"><Icon name="save" class="size-4" />Save notes</button>
      </section>
    </form>

    <!-- ═══════════════ HISTORY ═══════════════ -->
    <section class="panel">
      <div class="mb-4 inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-[var(--adm-soft)] p-1" role="group" aria-label="History">
        <button v-for="[key, label] in tabs" :key="key" type="button" class="rounded-lg px-4 py-2 text-xs font-semibold" :class="tab === key ? 'bg-[var(--adm-surface)] text-[var(--adm-accent)] shadow-sm' : 'text-ink-soft'" :aria-pressed="tab === key" @click="tab = key">{{ label }}</button>
      </div>
      <ol class="space-y-3 border-l-2 border-[var(--adm-accent)] pl-5">
        <li v-for="(item, i) in timeline" :key="`${tab}-${i}`" class="relative flex flex-wrap items-center gap-x-8 gap-y-2 rounded-xl border border-[var(--adm-line)] px-4 py-3">
          <span class="absolute top-1/2 -left-[1.72rem] size-3 -translate-y-1/2 rounded-full border-2 border-[var(--adm-accent)] bg-[var(--adm-surface)]" aria-hidden="true" />
          <div class="w-32"><p class="text-sm font-semibold">{{ day(item.at) }}</p><p class="text-xs text-ink-soft capitalize">{{ item.title }}</p></div>
          <div v-for="[label, value] in item.facts" :key="label" class="min-w-28 grow basis-28"><p class="text-xs text-ink-soft">{{ label }}</p><p class="text-sm font-medium">{{ value }}</p></div>
          <RouterLink v-if="item.to" :to="item.to" class="link">Open <Icon name="arrow" class="size-4" /></RouterLink>
        </li>
        <li v-if="!timeline.length" class="text-sm text-ink-soft">Nothing here yet.</li>
      </ol>
    </section>
  </div>
  <p v-else-if="error" role="alert" class="error-text">{{ error }}</p>
</template>
