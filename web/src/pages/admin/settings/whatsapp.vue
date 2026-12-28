<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/settings/runtime');
const form = reactive({ token: '', phoneId: '', alertTo: '', verifyToken: '', appSecret: '', templateAlert: '', templateReminder: '', templateReview: '' });
const error = ref('');
const notice = ref('');
const info = ref(null);
watch(data, (v) => { if (v) Object.assign(form, v.whatsapp, { token: '', appSecret: '' }); }, { immediate: true });

async function run(label, fn) {
  error.value = ''; notice.value = '';
  try { await fn(); notice.value = label; await load(); } catch (e) { error.value = errorText(e); }
}
const save = () => run('Saved', () => adminFetch('/api/admin/settings/whatsapp', { method: 'PUT', body: form }));
const check = () => run('Connected', async () => { info.value = await adminFetch('/api/admin/settings/whatsapp/check', { method: 'POST' }); });
const copy = (text) => navigator.clipboard?.writeText(text);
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
      <h2 class="sm:col-span-2">WhatsApp Business Cloud API</h2>
      <p class="text-sm text-ink-soft sm:col-span-2">Sends WhatsApp campaigns, automations, team alerts and replies from the Conversations inbox. Create the app in <a class="link" href="https://developers.facebook.com" target="_blank" rel="noopener">Meta for Developers</a> and copy the values below.</p>
      <div><FormField v-model="form.token" label="Access token (permanent)" type="password" autocomplete="new-password" :placeholder="data.whatsapp.tokenSet ? '•••••••• saved, leave blank to keep' : ''" optional /></div>
      <FormField v-model="form.phoneId" label="Phone number ID" />
      <FormField v-model="form.alertTo" label="Team numbers to alert (2547…, commas)" optional class="sm:col-span-2" />
      <h3 class="text-base sm:col-span-2">Receiving messages (webhook)</h3>
      <div class="sm:col-span-2 rounded bg-mist p-3 text-sm">In Meta, set the webhook callback URL to <code class="break-all font-semibold">{{ data.webhookUrl }}</code> and subscribe to <strong>messages</strong>. Use the verify token below. Your site must be reachable on the internet over HTTPS for Meta to deliver messages.
        <button type="button" class="link ml-2" @click="copy(data.webhookUrl)">Copy URL</button></div>
      <FormField v-model="form.verifyToken" label="Webhook verify token (any secret word you choose)" /><FormField v-model="form.appSecret" label="App secret (checks messages really come from Meta)" type="password" autocomplete="new-password" :placeholder="data.whatsapp.appSecretSet ? '•••••••• saved, leave blank to keep' : ''" optional />
      <h3 class="text-base sm:col-span-2">Approved template names (for messages outside 24 hours)</h3>
      <FormField v-model="form.templateAlert" label="Team alert template" optional /><FormField v-model="form.templateReminder" label="Booking reminder template" optional />
      <FormField v-model="form.templateReview" label="Review request template" optional />
      <p class="text-xs text-ink-soft sm:col-span-2">Alert and reminder templates need one body variable. The review request template needs one body variable (the article title) and a URL button with one variable (the signed review link). Without a template WhatsApp only delivers to people who wrote to you in the last 24 hours.</p>
      <div class="flex flex-wrap gap-3 sm:col-span-2"><button class="btn-dark"><Icon name="save" class="size-4" />Save</button><button type="button" class="btn-line" @click="check"><Icon name="check" class="size-4" />Test connection</button></div>
      <p v-if="info" class="text-sm text-green-800 sm:col-span-2">Connected to {{ info.verified_name }} ({{ info.display_phone_number }}).</p>
    </form>
  </div>
</template>
