<script setup>
const { data, error } = useAdminData('/api/admin/marketing/campaigns', []);
const pct = (s, k) => (s.sent ? `${Math.round((s[k] / s.sent) * 100)}%` : '—');
const card = (c) => ({ title: c.name, sub: c.channel, meta: [`Sent ${c.stats.sent}/${c.stats.total}`, dateTime(c.scheduled_at || c.started_at || c.created_at)], status: c.status, icon: 'mail', to: `/admin/campaigns/${c.id}` });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Campaigns</template>
      <RouterLink to="/admin/campaigns/new" class="btn-dark"><Icon name="plus" class="size-4" />New campaign</RouterLink>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <DashList :items="data || []" :card="card" name="campaigns" empty="No campaigns yet.">
      <div class="panel overflow-x-auto">
        <table v-if="data?.length" class="table">
          <thead><tr><th>Name</th><th>Channel</th><th>Status</th><th>Sent</th><th>Opened</th><th>Clicked</th><th>Failed</th><th>Date</th></tr></thead>
          <tbody>
            <tr v-for="c in data" :key="c.id">
              <td><RouterLink :to="`/admin/campaigns/${c.id}`" class="link">{{ c.name }}</RouterLink></td>
              <td class="capitalize">{{ c.channel }}</td><td><span class="badge">{{ c.status }}</span></td>
              <td>{{ c.stats.sent }}/{{ c.stats.total }}</td>
              <td>{{ c.channel === 'email' ? pct(c.stats, 'opened') : '—' }}</td><td>{{ c.channel === 'email' ? pct(c.stats, 'clicked') : '—' }}</td>
              <td>{{ c.stats.failed }}</td><td>{{ dateTime(c.scheduled_at || c.started_at || c.created_at) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="text-sm text-ink-soft">No campaigns yet.</p>
      </div>
    </DashList>
  </div>
</template>
