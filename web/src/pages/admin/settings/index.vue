<script setup>const { data, error, load } = useAdminData('/api/admin/settings');
const notice = ref('');
const rates = ref('');
const factors = ref('');
const pdf = ref(null);
const turnstileSecret = ref('');
const saveTurnstile = () => act('/api/admin/settings/integrations', 'PUT', { turnstileSecret: turnstileSecret.value }).then(() => { turnstileSecret.value = ''; });
const lines = (object) => Object.entries(object || {}).map(([k, v]) => `${k} = ${v}`).join('\n');
const parse = (text) => Object.fromEntries(text.split('\n').map((l) => l.split('=').map((p) => p.trim())).filter(([k, v]) => k && Number(v) > 0).map(([k, v]) => [k, Number(v)]));
watch(data, (value) => {
  rates.value = lines(value?.estimator?.perSquareMetre);
  factors.value = lines(value?.estimator?.typeFactor);
});
async function act(url, method, body) {
  notice.value = '';
  error.value = '';
  try {
    await adminFetch(url, { method, body });
    await load();
    notice.value = 'Saved';
  } catch (e) { error.value = errorText(e); }
}
const saveEstimator = () => act('/api/admin/settings/estimator', 'PUT', { ...data.value.estimator, perSquareMetre: parse(rates.value), typeFactor: parse(factors.value) });
function saveProfile() {
  const body = new FormData();
  body.append('file', pdf.value.files[0] || '');
  act('/api/admin/settings/company-profile', 'POST', body);
}
const fields = [['phone', 'Phone'], ['whatsapp', 'WhatsApp number (2547…)'], ['email', 'Email'], ['address', 'Address'], ['hours', 'Opening hours'], ['mapQuery', 'Google Maps search'], ['gtmId', 'Google Tag Manager ID'], ['clarityId', 'Microsoft Clarity project ID'], ['turnstileSiteKey', 'Turnstile site key'], ['googleReviewUrl', 'Google review link'], ['googleBusinessUrl', 'Google Business Profile link'], ['whatsappChannelUrl', 'WhatsApp Channel link']];
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Settings</template>
    </DashHero>
    <SettingsTabs />
    <ToastOn type="error" :text="error" />
    <ToastOn type="success" :text="notice" />
    <template v-if="data">
      <section class="panel"><h2 class="mb-3">Integration status</h2><ul class="flex flex-wrap gap-2"><li v-for="(on, key) in data.status" :key="key" class="badge" :class="on ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'">{{ key }}: {{ on ? 'configured' : 'not set' }}</li></ul></section>
      <form class="panel grid gap-3 sm:grid-cols-2" @submit.prevent="act('/api/admin/settings/site', 'PUT', data.site)">
        <h2 class="sm:col-span-2">Business details and website integrations</h2>
        <FormField v-for="[key, label] in fields" :key="key" v-model="data.site[key]" :label="label" />
        <FormField v-for="(url, network) in data.site.socials" :key="network" v-model="data.site.socials[network]" :label="`${network} link`" />
        <div class="sm:col-span-2">
          <FormField v-model="data.site.mapEmbedUrl" label="Google Maps embed (paste the whole iframe code or its link)" as="textarea" optional />
          <p class="mt-1 text-xs text-ink-soft">In Google Maps open the business, choose Share, then Embed a map, and copy the HTML. Leave blank to use the search above.</p>
        </div>
        <button class="btn-dark sm:w-fit"><Icon name="save" class="size-4" />Save details</button>
      </form>
      <form class="panel space-y-3" @submit.prevent="saveTurnstile">
        <h2>Spam protection (Cloudflare Turnstile)</h2>
        <p class="text-sm text-ink-soft">The site key above is public. The secret below stays on the server and is never shown again. Forms stop working on the live site until it is set.</p>
        <FormField v-model="turnstileSecret" label="Turnstile secret key" type="password" autocomplete="new-password" :placeholder="data.status.turnstile ? '•••••••• saved, leave blank to keep' : ''" optional class="max-w-md" />
        <button class="btn-dark" :disabled="!turnstileSecret"><Icon name="save" class="size-4" />Save secret</button>
      </form>
      <form class="panel space-y-3" @submit.prevent="saveEstimator">
        <h2>Cost estimator</h2>
        <label class="flex gap-3 text-sm"><input v-model="data.estimator.enabled" type="checkbox"> Enabled</label>
        <label class="flex gap-3 text-sm"><input v-model="data.estimator.approved" type="checkbox"> These rates are Pawil Ventures' approved figures (required before the public can see the estimator)</label>
        <FormField v-model="rates" label="Rate per m² in KES, one finish level per line (Name = number)" as="textarea" />
        <FormField v-model="factors" label="Building type multiplier, one per line (Name = number)" as="textarea" />
        <FormField v-model="data.estimator.spreadPercent" label="Range either side (%)" type="number" min="0" max="40" />
        <button class="btn-dark"><Icon name="save" class="size-4" />Save estimator</button>
      </form>
      <form class="panel space-y-3" @submit.prevent="saveProfile">
        <h2>Company profile PDF</h2>
        <p class="text-sm text-ink-soft">{{ data.hasProfile ? 'A profile is uploaded. Uploading again replaces it.' : 'No profile yet. The download page stays hidden until one is uploaded.' }}</p>
        <input ref="pdf" type="file" accept="application/pdf" aria-label="Company profile PDF" required>
        <button class="btn-dark block"><Icon name="plus" class="size-4" />Upload</button>
      </form>
    </template>
  </div>
</template>
