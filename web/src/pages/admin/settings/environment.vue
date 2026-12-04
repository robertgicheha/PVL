<script setup>const { data, error: loadError, load } = useAdminData('/api/admin/settings/env');
const values = reactive({ api: {}, web: {} });
const password = ref('');
const confirmDataKey = ref(false);
const error = ref('');
const notice = ref('');

watch(data, (d) => {
  if (!d) return;
  for (const file of ['api', 'web']) for (const f of d[file].fields) if (!f.secret) values[file][f.key] = f.value;
}, { immediate: true });
const groups = (file) => [...new Set((data.value?.[file]?.fields || []).map((f) => f.group))];
function changed(file) {
  return Object.fromEntries(Object.entries(values[file]).filter(([key, v]) => {
    const f = data.value[file].fields.find((x) => x.key === key);
    return typeof v === 'string' && (f.secret ? v !== '' : v !== f.value);
  }));
}
const dirty = computed(() => data.value && ['api', 'web'].some((f) => Object.keys(changed(f)).length));
const touchesDataKey = computed(() => data.value && 'DATA_KEY' in changed('api'));
const generate = (file, key) => {
  const bytes = crypto.getRandomValues(new Uint8Array(48));
  values[file][key] = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

async function save() {
  error.value = ''; notice.value = '';
  try {
    const out = await adminFetch('/api/admin/settings/env', { method: 'PUT', body: { password: password.value, api: changed('api'), web: changed('web'), confirmDataKey: confirmDataKey.value } });
    password.value = ''; confirmDataKey.value = false;
    values.api = {}; values.web = {};
    notice.value = out.restart ? 'Written to the files. Restart the API and the website for the changes to take effect. A backup copy of each file was saved as .env.bak.' : 'Nothing changed.';
    await load();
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
    <div class="rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <strong>Advanced.</strong> These are the server files <code>.env</code> for the API and the website. A wrong value can take the site offline, so each save needs your password and a restart. Passwords and keys are never shown; leave a box empty to keep the current value. Email, WhatsApp and AI details have their own tabs and do not need a restart.
    </div>
    <form v-if="data" class="space-y-5" @submit.prevent="save">
      <section v-for="file in ['api', 'web']" :key="file" class="panel space-y-4">
        <div><h2>{{ file === 'api' ? 'Back end (API)' : 'Front end (website)' }}</h2><p class="text-xs text-ink-soft">{{ data[file].path }} <span v-if="!data[file].exists" class="font-semibold text-red-700">(file not found: saving creates it)</span></p></div>
        <div v-for="group in groups(file)" :key="group">
          <h3 class="mb-2 text-sm font-bold text-ink-soft uppercase">{{ group }}</h3>
          <div class="grid gap-3 sm:grid-cols-2">
            <div v-for="f in data[file].fields.filter((x) => x.group === group)" :key="f.key">
              <label class="label" :for="`${file}-${f.key}`">{{ f.label }} <code class="text-xs font-normal text-ink-soft">{{ f.key }}</code></label>
              <div class="flex gap-2">
                <input :id="`${file}-${f.key}`" v-model="values[file][f.key]" class="input" :type="f.secret ? 'password' : 'text'" :autocomplete="f.secret ? 'new-password' : 'off'" :placeholder="f.secret ? (f.set ? '•••••••• set, leave blank to keep' : 'not set') : ''">
                <button v-if="f.secret && f.key.match(/SECRET|KEY/)" type="button" class="btn-line shrink-0" @click="generate(file, f.key)">Generate</button>
              </div>
              <p v-if="f.help" class="mt-1 text-xs text-ink-soft">{{ f.help }}</p>
            </div>
          </div>
        </div>
      </section>
      <section v-if="dirty" class="panel space-y-3">
        <label v-if="touchesDataKey" class="flex gap-2 rounded bg-red-50 p-3 text-sm text-red-900"><input v-model="confirmDataKey" type="checkbox"> I understand that changing DATA_KEY makes existing backups, 2FA enrolments and saved email, WhatsApp and AI passwords unreadable.</label>
        <FormField v-model="password" label="Your password (to confirm)" type="password" autocomplete="current-password" class="max-w-sm" />
        <button class="btn-dark" :disabled="!password"><Icon name="save" class="size-4" />Save to .env files</button>
      </section>
    </form>
  </div>
</template>
