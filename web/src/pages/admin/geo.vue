<script setup>
const { data, error, load } = useAdminData('/api/admin/geo');
const form = reactive({ engine: '', query: 'waterproofing contractor Nairobi', mentioned: 'No', notes: '' });
async function save() {
  try {
    await adminFetch('/api/admin/geo/mentions', { method: 'POST', body: { ...form, mentioned: form.mentioned === 'Yes' } });
    form.notes = '';
    await load();
  } catch (e) { error.value = errorText(e); }
}
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>AI search (GEO)</template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <template v-if="data">
      <div class="grid gap-4 xl:grid-cols-2">
        <AdminList title="AI-crawler visits, 28 days" :rows="data.crawlers" :columns="[['label', 'Crawler'], ['value', 'Visits'], ['last', 'Last seen', dateTime]]" />
        <AdminList title="AI-referred visits, 28 days" :rows="data.referrals" :columns="[['label', 'Engine'], ['value', 'Visits']]" />
      </div>
      <AdminList title="Pages AI crawlers read most" :rows="data.crawledPages" :columns="[['label', 'Page'], ['value', 'Visits']]" />
      <form class="panel grid gap-3 sm:grid-cols-3" @submit.prevent="save">
        <div class="sm:col-span-3"><h2>Record a mention check</h2><p class="text-sm text-ink-soft">Ask the AI engine the question in a new chat, then record whether it names Pawil Ventures. Answers vary between users and over time, so check monthly with the same questions.</p></div>
        <FormField v-model="form.engine" label="Engine" as="select" :options="['ChatGPT', 'Gemini', 'Perplexity', 'Claude', 'Copilot']" required />
        <FormField v-model="form.query" label="Question asked" required />
        <FormField v-model="form.mentioned" label="Pawil mentioned?" as="select" :options="['Yes', 'No']" required />
        <FormField v-model="form.notes" class="sm:col-span-3" label="Notes" optional />
        <button class="btn-dark"><Icon name="save" class="size-4" />Save check</button>
      </form>
      <AdminList title="Mention history" :rows="data.mentions" :columns="[['checked_at', 'Date', dateTime], ['engine', 'Engine'], ['query', 'Question'], ['mentioned', 'Mentioned', (v) => (v ? 'Yes' : 'No')], ['notes', 'Notes']]" />
    </template>
  </div>
</template>
