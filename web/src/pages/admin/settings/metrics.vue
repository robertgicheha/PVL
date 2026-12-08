<script setup>
// CONNECTIONS FOR WEBSITE METRICS: Google Analytics 4, Google Search Console, Microsoft Clarity and Bing Webmaster Tools.
// Keys are stored encrypted on the server and never shown again.
const { data, error: loadError, load } = useAdminData('/api/admin/settings/runtime');
const form = reactive({ ga4PropertyId: '', gscSiteUrl: '', googleServiceAccount: '', clarityToken: '', bingApiKey: '', bingSiteUrl: '' });
const error = ref('');
const notice = ref('');
const errors = ref({});
const status = ref(null);
watch(data, (v) => { if (v) Object.assign(form, v.metrics, { googleServiceAccount: '', clarityToken: '', bingApiKey: '' }); }, { immediate: true });
const set = computed(() => data.value?.metrics || {});

async function save() {
  error.value = ''; notice.value = ''; errors.value = {};
  try {
    await adminFetch('/api/admin/settings/metrics', { method: 'PUT', body: form });
    notice.value = 'Saved';
    await load();
  } catch (e) { errors.value = e.data?.fields || {}; error.value = errorText(e); }
}
async function clear(field) {
  if (!window.confirm('Remove this key?')) return;
  await adminFetch('/api/admin/settings/metrics', { method: 'PUT', body: { ...form, clear: [field] } });
  await load();
}
async function test() {
  error.value = ''; notice.value = '';
  try {
    const { errors: failures } = await adminFetch('/api/admin/metrics/refresh', { method: 'POST', silent: true });
    const { status: on } = await adminFetch('/api/admin/metrics?days=28');
    const NAMES = { ga4: 'Google Analytics', searchConsole: 'Search Console', clarity: 'Microsoft Clarity', bing: 'Bing Webmaster Tools' };
    status.value = Object.fromEntries(Object.entries(NAMES).map(([key, label]) => {
      const failure = failures.find((f) => f.startsWith(`${label}:`));
      return [key, { label, configured: on[key], ok: on[key] && !failure, error: failure?.slice(label.length + 2) }];
    }));
    notice.value = 'Checked. See the results below.';
  } catch (e) { error.value = errorText(e); }
}
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Settings</template>
    </DashHero>
    <SettingsTabs />
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />
    <form v-if="data" class="space-y-5" @submit.prevent="save">
      <section class="panel space-y-3">
        <h2>Website metrics connections</h2>
        <p class="text-sm text-ink-soft">The <RouterLink to="/admin/metrics" class="link">Website metrics</RouterLink> page always shows the website's own visit counter. Connect the tools below to add their figures. Data is fetched once a day and when you select Refresh.</p>
      </section>

      <section class="panel grid gap-3 sm:grid-cols-2">
        <h3 class="font-semibold sm:col-span-2">Google (Analytics 4 and Search Console)</h3>
        <ol class="list-decimal space-y-1 pl-5 text-xs text-ink-soft sm:col-span-2">
          <li>In Google Cloud Console create a project, enable the "Google Analytics Data API" and the "Google Search Console API".</li>
          <li>Create a service account, then Keys › Add key › JSON. Paste the whole file below.</li>
          <li>Add the service account's email as a Viewer in GA4 (Admin › Property access management) and as a user in Search Console (Settings › Users and permissions).</li>
        </ol>
        <FormField v-model="form.ga4PropertyId" label="GA4 property ID (numbers, from Admin › Property details)" :error="errors.ga4PropertyId" optional />
        <FormField v-model="form.gscSiteUrl" label="Search Console property (https://pawilventures.com/ or sc-domain:pawilventures.com)" :error="errors.gscSiteUrl" optional />
        <div class="sm:col-span-2">
          <FormField v-model="form.googleServiceAccount" label="Service account key (JSON)" as="textarea" :placeholder="set.googleServiceAccountSet ? '•••••••• saved, leave blank to keep' : '{ &quot;type&quot;: &quot;service_account&quot;, … }'" :error="errors.googleServiceAccount" optional />
          <button v-if="set.googleServiceAccountSet" type="button" class="link text-xs" @click="clear('googleServiceAccount')">Remove the saved key</button>
        </div>
      </section>

      <section class="panel grid gap-3 sm:grid-cols-2">
        <h3 class="font-semibold sm:col-span-2">Microsoft Clarity</h3>
        <p class="text-xs text-ink-soft sm:col-span-2">In Clarity open the project, Settings › Data Export › Generate new API token. Clarity gives the last 1 to 3 days only, and allows 10 requests a day, so it is fetched at most every 4 hours.</p>
        <div class="sm:col-span-2">
          <FormField v-model="form.clarityToken" label="Clarity data export token" type="password" autocomplete="new-password" :placeholder="set.clarityTokenSet ? '•••••••• saved, leave blank to keep' : ''" optional />
          <button v-if="set.clarityTokenSet" type="button" class="link text-xs" @click="clear('clarityToken')">Remove the saved token</button>
        </div>
      </section>

      <section class="panel grid gap-3 sm:grid-cols-2">
        <h3 class="font-semibold sm:col-span-2">Bing Webmaster Tools</h3>
        <p class="text-xs text-ink-soft sm:col-span-2">In Bing Webmaster Tools open Settings › API access › API key. Bing also powers Microsoft Copilot, DuckDuckGo and Yahoo results. New pages are announced to Bing automatically through IndexNow.</p>
        <div>
          <FormField v-model="form.bingApiKey" label="Bing API key" type="password" autocomplete="new-password" :placeholder="set.bingApiKeySet ? '•••••••• saved, leave blank to keep' : ''" optional />
          <button v-if="set.bingApiKeySet" type="button" class="link text-xs" @click="clear('bingApiKey')">Remove the saved key</button>
        </div>
        <FormField v-model="form.bingSiteUrl" label="Site address as in Bing (https://pawilventures.com/)" :error="errors.bingSiteUrl" optional />
      </section>

      <div class="flex flex-wrap gap-2">
        <button class="btn-dark"><Icon name="save" class="size-4" />Save connections</button>
        <button type="button" class="btn-line" @click="test"><Icon name="refresh" class="size-4" />Test the connections</button>
      </div>
      <section v-if="status" class="panel">
        <h3 class="mb-2 font-semibold">Connection test</h3>
        <ul class="space-y-1 text-sm">
          <li v-for="(s, name) in status" :key="name" class="flex flex-wrap items-center gap-2">
            <span class="badge" :class="s.ok ? 'bg-green-100 text-green-800' : s.configured ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'">{{ s.ok ? 'Working' : s.configured ? 'Error' : 'Not set' }}</span>
            <strong>{{ s.label || name }}</strong><span v-if="s.error" class="text-xs text-ink-soft">{{ s.error }}</span>
          </li>
        </ul>
      </section>
    </form>
  </div>
</template>
