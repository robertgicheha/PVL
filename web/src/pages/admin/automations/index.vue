<script setup>
const { data, error, load } = useAdminData('/api/admin/marketing/automations', []);
const meta = ref({ triggers: {} });
onMounted(async () => { meta.value = await adminFetch('/api/admin/marketing/automations/meta').catch(() => meta.value); });
const msg = ref('');
async function toggle(a) {
  msg.value = '';
  try {
    await adminFetch(`/api/admin/marketing/automations/${a.id}/status`, { method: 'POST', body: { status: a.status === 'active' ? 'paused' : 'active' } });
    await load();
  } catch (e) { msg.value = errorText(e); }
}
const card = (a) => ({ title: a.name, sub: meta.value?.triggers?.[a.trigger_type] || a.trigger_type, meta: [`Entered ${a.entered} · finished ${a.completed}`], status: a.status, icon: 'megaphone', to: `/admin/automations/${a.id}` });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Automations</template>
      <template #about>An automation starts when something happens (a trigger) and then runs its steps for each person, once. Emails and WhatsApp messages respect each person's consent.</template>
      <RouterLink to="/admin/automations/new" class="btn-dark"><Icon name="plus" class="size-4" />New automation</RouterLink>
    </DashHero>
    <ToastOn type="error" :text="error || msg" />
    <DashList :items="data || []" :card="card" name="automations" empty="No automations yet.">
      <div class="panel overflow-x-auto">
        <table v-if="data?.length" class="table">
          <thead><tr><th>Name</th><th>Starts when</th><th>Status</th><th>Entered</th><th>Finished</th><th /></tr></thead>
          <tbody>
            <tr v-for="a in data" :key="a.id">
              <td><RouterLink :to="`/admin/automations/${a.id}`" class="link">{{ a.name }}</RouterLink><p class="text-xs text-ink-soft">{{ a.description }}</p></td>
              <td>{{ meta.triggers[a.trigger_type] || a.trigger_type }}<span v-if="a.trigger_value"> ({{ a.trigger_value }})</span></td>
              <td><span class="badge" :class="a.status === 'active' ? 'bg-green-100 text-green-800' : ''">{{ a.status }}</span></td>
              <td>{{ a.entered }}</td><td>{{ a.completed }}</td>
              <td><button type="button" class="btn-line" @click="toggle(a)">{{ a.status === 'active' ? 'Pause' : 'Turn on' }}</button></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="text-sm text-ink-soft">No automations yet.</p>
      </div>
      <template #actions="{ row }">
          <button type="button" class="mini-btn" @click="toggle(row)"><Icon :name="row.status === 'active' ? 'close' : 'check'" class="size-3.5" />{{ row.status === 'active' ? 'Pause' : 'Turn on' }}</button>
      </template>
    </DashList>
  </div>
</template>
