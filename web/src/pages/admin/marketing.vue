<script setup>
const { data, error } = useAdminData('/api/admin/marketing/overview');
const rate = (stats, key) => (stats.sent ? `${Math.round((stats[key] / stats.sent) * 100)}%` : '—');
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Marketing and CRM</template>
      <div class="flex flex-wrap gap-2">
        <RouterLink to="/admin/campaigns/new" class="btn-dark"><Icon name="plus" class="size-4" />New campaign</RouterLink>
        <RouterLink to="/admin/contacts" class="btn-line">Contacts</RouterLink>
      </div>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <template v-if="data">
      <dl class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div class="panel"><dt class="text-sm text-ink-soft">Contacts</dt><dd class="text-3xl font-extrabold">{{ data.counts.contacts }}</dd><p class="text-xs text-ink-soft">{{ data.counts.new30 }} new in 30 days</p></div>
        <div class="panel"><dt class="text-sm text-ink-soft">Email subscribers</dt><dd class="text-3xl font-extrabold">{{ data.counts.subscribed }}</dd><p class="text-xs text-ink-soft">{{ data.counts.unsubscribed }} unsubscribed</p></div>
        <div class="panel"><dt class="text-sm text-ink-soft">WhatsApp consent</dt><dd class="text-3xl font-extrabold">{{ data.counts.whatsapp }}</dd></div>
        <RouterLink to="/admin/conversations" class="panel block hover:border-brand-500"><dt class="text-sm text-ink-soft">Open conversations</dt><dd class="text-3xl font-extrabold">{{ data.conversations.open }}</dd><p class="text-xs font-semibold text-amber-800">{{ data.conversations.unread }} unread</p></RouterLink>
      </dl>
      <section class="panel overflow-x-auto">
        <h2 class="mb-3">Recent campaigns</h2>
        <table v-if="data.campaigns.length" class="table">
          <thead><tr><th>Name</th><th>Channel</th><th>Status</th><th>Sent</th><th>Opened</th><th>Clicked</th></tr></thead>
          <tbody>
            <tr v-for="c in data.campaigns" :key="c.id">
              <td><RouterLink :to="`/admin/campaigns/${c.id}`" class="link">{{ c.name }}</RouterLink></td>
              <td class="capitalize">{{ c.channel }}</td><td><span class="badge">{{ c.status }}</span></td>
              <td>{{ c.stats.sent }}</td><td>{{ c.channel === 'email' ? rate(c.stats, 'opened') : '—' }}</td><td>{{ c.channel === 'email' ? rate(c.stats, 'clicked') : '—' }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="text-sm text-ink-soft">No campaigns yet. <RouterLink to="/admin/campaigns/new" class="link">Create the first one</RouterLink>.</p>
      </section>
      <div class="grid gap-4 md:grid-cols-2">
        <RouterLink to="/admin/automations" class="panel block hover:border-brand-500"><h2>Automations</h2><p class="mt-1 text-sm text-ink-soft">{{ data.automations.active }} running of {{ data.automations.total }}. Welcome emails, follow-ups and tagging that run on their own.</p></RouterLink>
        <RouterLink to="/admin/settings/ai" class="panel block hover:border-brand-500"><h2>Write with AI</h2><p class="mt-1 text-sm text-ink-soft">{{ data.ai ? 'AI is on. Use "Write with AI" in campaigns and chat replies.' : 'Not set up yet. Add a key in Settings > AI.' }}</p></RouterLink>
      </div>
    </template>
  </div>
</template>
