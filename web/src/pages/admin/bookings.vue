<script setup>
const { data, error, load } = useAdminData('/api/admin/bookings', []);
async function setStatus(booking, status) {
  try {
    await adminFetch(`/api/admin/bookings/${booking.id}`, { method: 'PATCH', body: { status } });
  } catch (e) { error.value = errorText(e); }
  await load();
}
const card = (b) => ({ title: b.name, sub: dateTime(b.slot), meta: [b.kind.replace('_', ' '), b.location].filter(Boolean), icon: 'calendar', to: { path: '/admin/leads', query: { id: b.lead_id } } });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Bookings</template>
      <template #about>Confirming or cancelling sends the client a message. Confirmed visits get a reminder 24 hours before.</template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <DashList :items="data || []" :card="card" name="bookings" empty="No bookings yet.">
      <div class="panel overflow-x-auto">
        <table class="table">
          <thead><tr><th>When (EAT)</th><th>Client</th><th>Type</th><th>Location</th><th>Status</th></tr></thead>
          <tbody>
            <tr v-for="b in data" :key="b.id">
              <td>{{ dateTime(b.slot) }}</td>
              <td><RouterLink class="link" :to="{ path: '/admin/leads', query: { id: b.lead_id } }">{{ b.name }}</RouterLink><br>+{{ b.phone }}</td>
              <td>{{ b.kind.replace('_', ' ') }}</td><td>{{ b.location }}</td>
              <td><select class="input" :aria-label="`Status for ${b.name}`" :value="b.status" @change="setStatus(b, $event.target.value)"><option v-for="s in ['requested', 'confirmed', 'done', 'cancelled']" :key="s">{{ s }}</option></select></td>
            </tr>
          </tbody>
        </table>
        <p v-if="!data?.length" class="py-4 text-sm text-ink-soft">No bookings yet.</p>
      </div>
      <template #actions="{ row }">
          <select class="mini-select" :aria-label="`Status for ${row.name}`" :value="row.status" @change="setStatus(row, $event.target.value)"><option v-for="s in ['requested', 'confirmed', 'done', 'cancelled']" :key="s">{{ s }}</option></select>
      </template>
    </DashList>
  </div>
</template>
