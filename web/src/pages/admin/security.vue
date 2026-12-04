<script setup>
const { data, error, load } = useAdminData('/api/admin/security');
const block = reactive({ ip: '', reason: '' });
const notice = ref('');
async function act(url, method, body, done = 'Saved') {
  notice.value = '';
  try {
    await adminFetch(url, { method, body });
    await load();
    notice.value = done;
  } catch (e) { error.value = errorText(e); }
}
const download = (id) => adminDownload(`/api/admin/backups/${id}`);
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Security and backups</template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <ToastOn type="success" :text="notice" />
    <template v-if="data">
      <form class="panel grid gap-3 sm:grid-cols-3" @submit.prevent="act('/api/admin/security', 'PUT', data.settings)">
        <h2 class="sm:col-span-3">Sign-in rules</h2>
        <FormField v-model="data.settings.maxAttempts" label="Failed attempts before lock" type="number" min="3" max="10" />
        <FormField v-model="data.settings.lockMinutes" label="Lock time (minutes)" type="number" min="5" max="1440" />
        <FormField v-model="data.settings.sessionDays" label="Session length (days)" type="number" min="1" max="30" />
        <button class="btn-dark sm:w-fit"><Icon name="save" class="size-4" />Save rules</button>
      </form>
      <section class="panel">
        <div class="flex flex-wrap justify-between gap-3"><h2>Backups</h2><button type="button" class="btn-dark" @click="act('/api/admin/backups', 'POST', {}, 'Backup completed')">Back up now</button></div>
        <p class="mt-1 text-sm text-ink-soft">Encrypted nightly after 2:00 AM and kept for 30 days.</p>
        <ul class="mt-3 space-y-1 text-sm"><li v-for="b in data.backups" :key="b.id">{{ dateTime(b.created_at) }} · {{ b.status === 'ok' ? `${(b.size / 1024).toFixed(0)} KB` : `FAILED: ${b.error}` }} <button v-if="b.status === 'ok'" type="button" class="link" @click="download(b.id)">Download</button></li></ul>
      </section>
      <section class="panel space-y-3">
        <h2>Blocked IP addresses</h2>
        <p class="text-sm text-ink-soft">Your address: {{ data.ip }}</p>
        <form class="flex flex-wrap items-end gap-3" @submit.prevent="act('/api/admin/blocked-ips', 'POST', { ...block }, 'Address blocked')">
          <FormField v-model="block.ip" label="IP address" required /><FormField v-model="block.reason" label="Reason" /><button class="btn-dark">Block</button>
        </form>
        <ul class="text-sm"><li v-for="b in data.blocked" :key="b.id">{{ b.ip }} — {{ b.reason }} <button type="button" class="link" @click="act(`/api/admin/blocked-ips/${b.id}`, 'DELETE', undefined, 'Address unblocked')">Unblock</button></li></ul>
      </section>
      <AdminList title="Login history" :rows="data.logins" :columns="[['created_at', 'When', dateTime], ['email', 'Email'], ['success', 'Result', (v) => (v ? 'Success' : 'Failed')], ['reason', 'Reason'], ['ip', 'IP']]" />
      <AdminList title="Access log (changes and denied requests)" :rows="data.access" :columns="[['created_at', 'When', dateTime], ['user', 'User'], ['method', 'Method'], ['path', 'Path'], ['status', 'Status'], ['ip', 'IP']]" />
      <AdminList title="Cookie consent log" :rows="data.consents" :columns="[['created_at', 'When', dateTime], ['visitor_id', 'Visitor'], ['analytics', 'Analytics'], ['marketing', 'Marketing'], ['functional', 'Chat and maps'], ['policy_version', 'Version']]" />
      <AdminList title="Messages not yet delivered" :rows="data.messages" :columns="[['created_at', 'When', dateTime], ['channel', 'Channel'], ['recipient', 'To'], ['status', 'Status'], ['error', 'Detail']]" />
    </template>
  </div>
</template>
