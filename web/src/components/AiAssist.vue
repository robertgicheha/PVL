<script setup>
// "Write with AI" box. The result is handed to the parent, which decides where it goes; nothing is saved or sent from here.
const props = defineProps({
  kind: { type: String, required: true }, // email | whatsapp | subject | reply
  history: { type: Array, default: () => [] },
  placeholder: { type: String, default: 'What should the message say? For example: remind clients to check their roofs before the rains.' },
});
const emit = defineEmits(['result']);
const open = ref(false);
const prompt = ref('');
const tone = ref('Friendly');
const busy = ref(false);
const error = ref('');

async function run() {
  busy.value = true;
  error.value = '';
  try {
    emit('result', await adminFetch('/api/admin/marketing/ai/generate', {
      method: 'POST', body: { kind: props.kind, prompt: prompt.value, tone: tone.value, history: props.history },
    }));
    if (props.kind !== 'reply') open.value = false;
  } catch (e) { error.value = errorText(e); } finally { busy.value = false; }
}
</script>

<template>
  <div>
    <button type="button" class="btn-line" :aria-expanded="open" @click="open = !open">&#10024; Write with AI</button>
    <div v-if="open" class="mt-3 space-y-3 rounded-lg border border-brand-300 bg-brand-50 p-4">
      <FormField v-model="prompt" label="What should it say?" as="textarea" rows="3" :placeholder="placeholder" />
      <label class="block max-w-xs"><span class="label">Tone</span>
        <select v-model="tone" class="input"><option>Friendly</option><option>Professional</option><option>Short and direct</option><option>Warm and reassuring</option></select></label>
      <p class="text-xs text-ink-soft">Only the text you type{{ kind === 'reply' ? ' and the recent messages in this chat' : '' }} is sent to your AI provider. Always read the result before using it.</p>
      <p v-if="error" role="alert" class="error-text">{{ error }}</p>
      <button type="button" class="btn-dark" :disabled="busy" @click="run">{{ busy ? 'Writing…' : 'Generate' }}</button>
    </div>
  </div>
</template>
