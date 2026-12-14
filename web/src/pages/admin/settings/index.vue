<script setup>const { data, error, load } = useAdminData('/api/admin/settings');
const notice = ref('');
const rates = ref('');
const factors = ref('');
const pdf = ref(null);
const captcha = ref({ turnstileSecret: '', recaptchaSecret: '' });
const saveCaptcha = () => act('/api/admin/settings/integrations', 'PUT', {
  turnstileSecret: captcha.value.turnstileSecret,
  recaptchaSecret: captcha.value.recaptchaSecret,
  recaptchaMinScore: data.value.integrations.recaptchaMinScore,
}).then(() => { captcha.value = { turnstileSecret: '', recaptchaSecret: '' }; });
const captchaProviders = [
  ['turnstile', 'Cloudflare Turnstile'],
  ['recaptcha-v2', 'Google reCAPTCHA v2 (tick "I am not a robot")'],
  ['recaptcha-v3', 'Google reCAPTCHA v3 (invisible, scored)'],
  ['none', 'None'],
];
const lines = (object) => Object.entries(object || {}).map(([k, v]) => `${k} = ${v}`).join('\n');
const parse = (text) => Object.fromEntries(text.split('\n').map((l) => l.split('=').map((p) => p.trim())).filter(([k, v]) => k && Number(v) > 0).map(([k, v]) => [k, Number(v)]));
watch(data, (value) => {
  rates.value = lines(value?.estimator?.perSquareMetre);
  factors.value = lines(value?.estimator?.typeFactor);
  if (value?.site && !value.site.captchaProvider) value.site.captchaProvider = 'turnstile';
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
const fields = [['phone', 'Phone'], ['whatsapp', 'WhatsApp number (2547…)'], ['email', 'Email'], ['address', 'Address'], ['hours', 'Opening hours'], ['mapQuery', 'Google Maps search'], ['gtmId', 'Google Tag Manager ID'], ['clarityId', 'Microsoft Clarity project ID'], ['turnstileSiteKey', 'Turnstile site key'], ['recaptchaSiteKey', 'Google reCAPTCHA site key'], ['googleReviewUrl', 'Google review link'], ['googleBusinessUrl', 'Google Business Profile link'], ['whatsappChannelUrl', 'WhatsApp Channel link']];
const statusFlags = computed(() => Object.entries(data.value?.status || {}).filter(([, on]) => typeof on === 'boolean'));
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
      <section class="panel"><h2 class="mb-3">Integration status</h2><ul class="flex flex-wrap gap-2"><li v-for="[key, on] in statusFlags" :key="key" class="badge" :class="on ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'">{{ key }}: {{ on ? 'configured' : 'not set' }}</li></ul></section>
      <form class="panel grid gap-3 sm:grid-cols-2" @submit.prevent="act('/api/admin/settings/site', 'PUT', data.site)">
        <h2 class="sm:col-span-2">Business details and website integrations</h2>
        <div class="sm:col-span-2">
          <label for="captcha-provider" class="label">Spam protection</label>
          <select id="captcha-provider" v-model="data.site.captchaProvider" class="input max-w-md">
            <option v-for="[value, label] in captchaProviders" :key="value" :value="value">{{ label }}</option>
          </select>
          <p class="mt-1 text-xs text-ink-soft">The site keys are saved with these details. With "None", forms rely on the hidden honeypot field and rate limits only.</p>
        </div>
        <FormField v-for="[key, label] in fields" :key="key" v-model="data.site[key]" :label="label" />
        <FormField v-for="(url, network) in data.site.socials" :key="network" v-model="data.site.socials[network]" :label="`${network} link`" />
        <div class="sm:col-span-2">
          <FormField v-model="data.site.mapEmbedUrl" label="Google Maps embed (paste the whole iframe code or its link)" as="textarea" optional />
          <p class="mt-1 text-xs text-ink-soft">In Google Maps open the business, choose Share, then Embed a map, and copy the HTML. Leave blank to use the search above.</p>
        </div>
        <button class="btn-dark sm:w-fit"><Icon name="save" class="size-4" />Save details</button>
      </form>
      <form class="panel space-y-3" @submit.prevent="saveCaptcha">
        <h2>Spam protection keys</h2>
        <p class="text-sm text-ink-soft">The site key is public and saved above. The matching secret stays on the server and is never shown again. Forms stop working on the live site until the secret for the chosen provider is set. Leave a secret blank to keep the one already saved.</p>
        <FormField v-model="captcha.turnstileSecret" label="Cloudflare Turnstile secret key" type="password" autocomplete="new-password" :placeholder="data.integrations.turnstileSecretSet ? '•••••••• saved, leave blank to keep' : ''" optional class="max-w-md" />
        <FormField v-model="captcha.recaptchaSecret" label="Google reCAPTCHA secret key" type="password" autocomplete="new-password" :placeholder="data.integrations.recaptchaSecretSet ? '•••••••• saved, leave blank to keep' : ''" optional class="max-w-md" />
        <FormField v-model="data.integrations.recaptchaMinScore" label="reCAPTCHA v3 minimum score (0 to 1, higher is stricter)" type="number" step="0.1" min="0" max="1" class="max-w-md" />
        <button class="btn-dark"><Icon name="save" class="size-4" />Save spam protection</button>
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
        <p class="text-sm text-ink-soft">{{ data.hasProfile ? 'A profile is uploaded. Uploading again replaces it.' : 'No profile yet. The profile page stays hidden until one is uploaded.' }}</p>
        <input ref="pdf" type="file" accept="application/pdf" aria-label="Company profile PDF" required>
        <button class="btn-dark block"><Icon name="plus" class="size-4" />Upload</button>
      </form>
    </template>
  </div>
</template>
