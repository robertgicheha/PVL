<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/settings/runtime');
const form = reactive({ provider: 'openai', apiKey: '', model: '', baseUrl: '', openaiKey: '', openaiModel: '', geminiKey: '', geminiModel: '', brandVoice: '' });
const error = ref('');
const notice = ref('');
const errors = ref({});
const sample = ref('');
watch(data, (v) => { if (v) Object.assign(form, v.ai, { apiKey: '', openaiKey: '', geminiKey: '' }); }, { immediate: true });
const engines = useAiEngines();

async function run(label, fn) {
  error.value = ''; notice.value = ''; errors.value = {};
  try { await fn(); notice.value = label; await load(); } catch (e) { errors.value = e.data?.fields || {}; error.value = errorText(e); }
}
const save = () => run('Saved', async () => { await adminFetch('/api/admin/settings/ai', { method: 'PUT', body: form }); await engines.load(true); });
const test = () => run('The AI service answered', async () => { sample.value = (await adminFetch('/api/admin/settings/ai/test', { method: 'POST' })).sample; });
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
      <h2 class="sm:col-span-2">AI writing assistant</h2>
      <p class="text-sm text-ink-soft sm:col-span-2">Powers the AI buttons beside text boxes, the article editor, the page builder, bulk blog posts and email writing. Add a key for ChatGPT, Gemini or both. You pay each provider directly for what you use.</p>
      <label class="sm:col-span-2"><span class="label">Use by default</span><select v-model="form.provider" class="input"><option value="openai">ChatGPT (OpenAI)</option><option value="gemini">Gemini (Google)</option><option value="anthropic">Claude (Anthropic)</option></select></label>
      <FormField v-model="form.openaiKey" label="ChatGPT (OpenAI) API key" type="password" autocomplete="new-password" :placeholder="data.ai.openaiKeySet ? '•••••••• saved, leave blank to keep' : 'sk-…'" optional />
      <FormField v-model="form.openaiModel" label="ChatGPT model" placeholder="gpt-4o-mini" />
      <FormField v-model="form.geminiKey" label="Gemini (Google) API key" type="password" autocomplete="new-password" :placeholder="data.ai.geminiKeySet ? '•••••••• saved, leave blank to keep' : 'AIza…'" optional />
      <FormField v-model="form.geminiModel" label="Gemini model" placeholder="gemini-2.5-flash" />
      <details class="sm:col-span-2"><summary class="cursor-pointer text-sm">Claude, or another OpenAI-compatible service (optional)</summary>
        <p class="my-2 text-xs text-ink-soft">This key belongs to the provider chosen under "Use by default".</p>
        <div class="grid gap-3 sm:grid-cols-3">
          <FormField v-model="form.apiKey" label="API key" type="password" autocomplete="new-password" :placeholder="data.ai.apiKeySet ? '•••••••• saved, leave blank to keep' : ''" optional />
          <FormField v-model="form.model" label="Model" />
          <FormField v-model="form.baseUrl" label="Custom base URL" optional :error="errors.baseUrl" placeholder="https://…" />
        </div>
      </details>
      <FormField v-model="form.brandVoice" label="Brand voice: how Pawil Ventures sounds" as="textarea" rows="4" class="sm:col-span-2" />
      <p class="text-xs text-ink-soft sm:col-span-2">Only what staff type into the AI box (and, for reply suggestions, the recent chat messages) is sent to the provider. Contact lists are never sent.</p>
      <div class="flex flex-wrap gap-3 sm:col-span-2"><button class="btn-dark"><Icon name="save" class="size-4" />Save</button><button type="button" class="btn-line" @click="test"><Icon name="check" class="size-4" />Test</button></div>
      <p v-if="sample" class="text-sm sm:col-span-2">Sample subject line: <strong>{{ sample }}</strong></p>
    </form>
  </div>
</template>
