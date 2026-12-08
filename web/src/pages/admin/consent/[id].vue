<script setup>
// Dashboard › Cookie consent › one visitor: their consent history (proof of what they agreed to and when), where they
// came from, what they read (only while analytics was allowed) and, if they sent a form, their contact and enquiries.
const route = useRoute();
const data = ref(null);
const error = ref('');
onMounted(async () => {
  try { data.value = await adminFetch(`/api/admin/consent/visitors/${encodeURIComponent(String(route.params.id))}`); } catch (e) { error.value = errorText(e); }
});
const day = (value) => (value ? new Date(value).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }) : '–');
const actionLabel = { accept_all: 'Accepted all', reject_all: 'Rejected all', custom: 'Chose categories', withdraw: 'Withdrew consent' };
const yes = (v) => (v ? 'Yes' : 'No');
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>{{ data?.contact?.name || `Visitor ${String(route.params.id).slice(0, 8)}` }}</template>
      <template #about>Consent history, source and pages read. Pages are recorded only while this visitor allows analytics.</template>
      <router-link to="/admin/consent" class="btn btn-line">All visitors</router-link>
      <router-link v-if="data?.contact" :to="`/admin/contacts?id=${data.contact.id}`" class="btn btn-brand">Open contact</router-link>
    </DashHero>
    <ToastOn type="error" :text="error" />

    <template v-if="data">
      <div class="grid gap-5 lg:grid-cols-3">
        <section class="panel">
          <h2 class="text-base font-semibold">Current choice</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Answer</dt><dd class="font-semibold">{{ actionLabel[data.visitor.consent_action] || '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Analytics</dt><dd>{{ yes(data.visitor.analytics) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Marketing</dt><dd>{{ yes(data.visitor.marketing) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Chat and maps</dt><dd>{{ yes(data.visitor.functional) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Answered</dt><dd>{{ day(data.visitor.consent_at) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Policy version</dt><dd>{{ data.visitor.policy_version }}</dd></div>
          </dl>
        </section>
        <section class="panel">
          <h2 class="text-base font-semibold">Visits</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">First seen</dt><dd>{{ day(data.visitor.first_seen) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Last seen</dt><dd>{{ day(data.visitor.last_seen) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Visits · pages · forms</dt><dd class="tabular-nums">{{ data.visitor.visits }} · {{ data.visitor.pageviews }} · {{ data.visitor.forms }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">First came from</dt><dd>{{ data.visitor.first_source || '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Landing page</dt><dd class="truncate">{{ data.visitor.landing_page || '–' }}</dd></div>
            <div v-for="(v, k) in data.visitor.first_utm" :key="k" class="flex justify-between gap-3"><dt class="text-ink-soft">{{ k }}</dt><dd>{{ v }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Device</dt><dd>{{ data.visitor.device || '–' }}</dd></div>
          </dl>
        </section>
        <section class="panel">
          <h2 class="text-base font-semibold">Contact</h2>
          <dl v-if="data.contact" class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Name</dt><dd>{{ data.contact.name || '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Email</dt><dd class="truncate">{{ data.contact.email || '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Phone</dt><dd>{{ data.contact.phone ? `+${data.contact.phone}` : '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">Marketing email</dt><dd>{{ data.contact.email_status }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-ink-soft">WhatsApp marketing</dt><dd>{{ yes(data.contact.wa_opt_in) }}</dd></div>
          </dl>
          <p v-else class="mt-3 text-sm text-ink-soft">Anonymous. This visitor has not sent a form from this browser.</p>
          <ul v-if="data.leads.length" class="mt-4 space-y-1 border-t border-[var(--adm-line)] pt-3 text-sm">
            <li v-for="l in data.leads" :key="l.id"><router-link :to="`/admin/leads?id=${l.id}`" class="text-brand-700 hover:underline">{{ l.ref }}</router-link> · {{ l.type }} · {{ day(l.created_at) }}</li>
          </ul>
        </section>
      </div>

      <section v-if="Object.keys(data.visitor.interests || {}).length" class="panel">
        <h2 class="text-base font-semibold">Topics read</h2>
        <ul class="mt-3 flex flex-wrap gap-2 text-sm">
          <li v-for="[topic, count] in Object.entries(data.visitor.interests).sort((a, b) => b[1] - a[1])" :key="topic" class="rounded-full bg-[var(--adm-soft)] px-3 py-1">{{ topic }} · {{ count }}</li>
        </ul>
      </section>

      <div class="grid gap-5 lg:grid-cols-2">
        <section class="panel">
          <h2 class="text-base font-semibold">Consent history</h2>
          <ol class="mt-3 space-y-3 text-sm">
            <li v-for="(h, i) in data.history" :key="i" class="border-l-2 border-[var(--adm-line)] pl-3">
              <p class="font-semibold">{{ actionLabel[h.action] || 'Answered' }} <span class="font-normal text-ink-soft">· {{ day(h.created_at) }}</span></p>
              <p class="text-xs text-ink-soft">Analytics {{ yes(h.analytics) }} · Marketing {{ yes(h.marketing) }} · Chat and maps {{ yes(h.functional) }} · policy v{{ h.policy_version }}<template v-if="h.page"> · on {{ h.page }}</template></p>
            </li>
          </ol>
        </section>
        <section class="panel">
          <h2 class="text-base font-semibold">Pages read</h2>
          <ol v-if="data.pages.length" class="mt-3 max-h-[28rem] space-y-2 overflow-y-auto text-sm">
            <li v-for="(p, i) in data.pages" :key="i" class="flex justify-between gap-4"><a :href="p.path" target="_blank" rel="noopener" class="truncate text-brand-700 hover:underline" :title="p.title">{{ p.title || p.path }}</a><span class="shrink-0 text-xs text-ink-soft">{{ day(p.created_at) }}</span></li>
          </ol>
          <p v-else class="mt-3 text-sm text-ink-soft">None recorded. Pages are recorded only while the visitor allows analytics.</p>
        </section>
      </div>
    </template>
  </div>
</template>
