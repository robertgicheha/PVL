<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/settings/runtime');
const form = reactive({ host: '', port: '587', user: '', pass: '', from: '', replyTo: '', alertEmails: '', perMinute: '60', dailyCap: '2000' });
const error = ref('');
const notice = ref('');
const errors = ref({});
const testTo = ref('');
watch(data, (v) => { if (v) Object.assign(form, v.email, { pass: '' }); }, { immediate: true });

async function run(label, fn) {
  error.value = ''; notice.value = ''; errors.value = {};
  try { await fn(); notice.value = label; await load(); } catch (e) { errors.value = e.data?.fields || {}; error.value = errorText(e); }
}
const save = () => run('Saved', () => adminFetch('/api/admin/settings/email', { method: 'PUT', body: form }));
const verify = () => run('The mail server accepted the login', () => adminFetch('/api/admin/settings/email/verify', { method: 'POST' }));
const sendTest = () => run(`Test email sent to ${testTo.value}`, () => adminFetch('/api/admin/settings/email/test', { method: 'POST', body: { to: testTo.value } }));
const clearPass = () => run('Password removed', () => adminFetch('/api/admin/settings/email', { method: 'PUT', body: { ...form, clear: ['pass'] } }));
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Settings</template>
    </DashHero>
    <SettingsTabs />
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />
    <form v-if="data" class="panel grid gap-3 sm:grid-cols-2" @submit.prevent="save">
      <h2 class="sm:col-span-2">Outgoing email (SMTP)</h2>
      <p class="text-sm text-ink-soft sm:col-span-2">Used for enquiry alerts, booking messages, the newsletter confirmation and every email campaign. Use the details from your email host (for example the mailbox on your Pawil domain, Brevo SMTP, Zoho or Google Workspace).</p>
      <FormField v-model="form.host" label="SMTP host" placeholder="smtp.example.com" /><FormField v-model="form.port" label="Port (587 or 465)" :error="errors.port" />
      <FormField v-model="form.user" label="Username" optional />
      <div><FormField v-model="form.pass" label="Password" type="password" autocomplete="new-password" :placeholder="data.email.passSet ? '•••••••• saved, leave blank to keep' : ''" optional />
        <button v-if="data.email.passSet" type="button" class="link mt-1" @click="clearPass">Remove saved password</button></div>
      <FormField v-model="form.from" label="From (name and address)" placeholder="Pawil Ventures <info@pawilventures.com>" />
      <FormField v-model="form.replyTo" label="Reply-to address" optional :error="errors.replyTo" />
      <FormField v-model="form.alertEmails" label="Team alert emails (commas): get every new enquiry and chat" class="sm:col-span-2" />
      <FormField v-model="form.perMinute" label="Campaign emails per minute" type="number" min="1" /><FormField v-model="form.dailyCap" label="Campaign emails per day (stay under your host's limit)" type="number" min="1" />
      <div class="flex flex-wrap gap-3 sm:col-span-2"><button class="btn-dark"><Icon name="save" class="size-4" />Save</button><button type="button" class="btn-line" @click="verify">Check login</button></div>
    </form>
    <section v-if="data" class="panel space-y-3">
      <h2>Send a test email</h2>
      <div class="flex flex-wrap items-end gap-3"><FormField v-model="testTo" label="Send to" type="email" class="w-72" /><button type="button" class="btn-line" :disabled="!testTo" @click="sendTest"><Icon name="mail" class="size-4" />Send test</button></div>
      <p class="text-xs text-ink-soft">To avoid landing in spam, publish SPF, DKIM and DMARC records for your sending domain (see the deployment guide).</p>
    </section>
  </div>
</template>
