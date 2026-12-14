<script setup>
// "AI" beside anything being written. Nothing changes until the writer reads the suggestion and selects "Use this".
//   mode: text (a field), html (an article or page), seo (search fields), section (a page builder section)
const props = defineProps({
  mode: { type: String, default: 'text' },
  current: { type: [String, Number], default: '' },
  context: { type: String, default: '' },
  label: { type: String, default: 'AI' },
});
const emit = defineEmits(['use']);
const { state, chosen, load } = useAiEngines();
const open = ref(false);
const action = ref('write');
const instruction = ref('');
const tone = ref('Professional');
const busy = ref(false);
const result = ref(null);
const dialog = ref(null);

async function show() {
  action.value = String(props.current || '').trim() ? 'improve' : 'write';
  result.value = null;
  open.value = true;
  await load();
  await nextTick();
  dialog.value?.showModal();
}
function close() { dialog.value?.close(); open.value = false; }
async function run() {
  busy.value = true;
  result.value = null;
  try {
    result.value = await adminFetch('/api/admin/studio/ai/write', {
      method: 'POST', silent: true,
      body: { mode: props.mode, action: action.value, instruction: instruction.value, current: action.value === 'write' ? '' : String(props.current || ''), context: props.context, tone: tone.value, engine: chosen.value },
    });
  } catch (e) { toast.error(errorText(e)); } finally { busy.value = false; }
}
function use() {
  const r = result.value;
  emit('use', props.mode === 'seo' || props.mode === 'media' ? r : props.mode === 'text' ? r.text : r.html);
  close();
}
const actions = [['write', 'Write new'], ['improve', 'Improve'], ['shorten', 'Shorten'], ['expand', 'Expand'], ['fix', 'Fix spelling']];
</script>

<template>
  <span class="inline-flex">
    <button type="button" class="ai-button" :aria-label="`Write with AI${context ? `: ${context}` : ''}`" @click="show"><Icon name="spark" class="size-3.5" />{{ label }}</button>
      <dialog v-if="open" ref="dialog" class="ai-dialog" aria-label="Write with AI" @close="open = false" @click.self="close">
        <!-- A div, not a form: this window can be opened from inside the page's own form. -->
        <div class="space-y-3 p-5">
          <div class="flex items-center justify-between gap-3">
            <h2 class="section-title"><Icon name="spark" class="size-5" />Write with AI</h2>
            <button type="button" class="icon-btn !size-9" aria-label="Close" @click="close"><Icon name="close" class="size-4" /></button>
          </div>
          <p v-if="state.loaded && !state.list.length" class="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
            No AI key yet. An administrator adds a ChatGPT or Gemini key under <RouterLink to="/admin/settings/ai" class="underline" @click="close">Settings &gt; AI writing</RouterLink>.
          </p>
          <div v-if="state.list.length > 1" class="segmented" role="group" aria-label="AI engine">
            <button v-for="e in state.list" :key="e.id" type="button" :class="chosen === e.id && 'is-on'" :aria-pressed="chosen === e.id" @click="chosen = e.id">{{ e.name }}</button>
          </div>
          <p v-else-if="state.list.length" class="text-xs text-ink-soft">Using {{ state.list[0].name }}</p>
          <div v-if="mode === 'text' || mode === 'html'" class="segmented flex-wrap" role="group" aria-label="What to do">
            <button v-for="[key, text] in actions" :key="key" type="button" :class="action === key && 'is-on'" :aria-pressed="action === key" :disabled="key !== 'write' && !String(current || '').trim()" @click="action = key">{{ text }}</button>
          </div>
          <label class="block"><span class="label">{{ mode === 'section' ? 'What should this section show?' : 'Instructions (optional)' }}</span>
            <textarea v-model="instruction" class="input" rows="3" :placeholder="mode === 'section' ? 'Three reasons to waterproof a flat roof before the rains' : 'For example: mention that we visit the site first'" /></label>
          <label class="block max-w-xs"><span class="label">Tone</span><select v-model="tone" class="input"><option>Professional</option><option>Friendly</option><option>Short and direct</option><option>Warm and reassuring</option></select></label>
          <div v-if="result" class="max-h-64 overflow-auto rounded-lg border border-[var(--adm-line)] bg-[var(--adm-soft)] p-3 text-sm">
            <dl v-if="mode === 'seo' || mode === 'media'" class="space-y-1"><div v-for="(value, key) in result" :key="key"><dt class="text-xs text-ink-soft capitalize">{{ String(key).replace(/_/g, ' ') }}</dt><dd>{{ value }}</dd></div></dl>
            <p v-else-if="mode === 'text'" class="whitespace-pre-line">{{ result.text }}</p>
            <div v-else class="prose-pv" v-html="result.html" />
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn-brand" :disabled="busy || !state.list.length" @click="run"><Icon name="spark" class="size-4" />{{ busy ? 'Writing…' : result ? 'Try again' : 'Generate' }}</button>
            <button v-if="result" type="button" class="btn-line" @click="use"><Icon name="check" class="size-4" />Use this</button>
          </div>
          <p class="text-[11px] text-ink-soft">Your instructions and the text of this field are sent to the AI provider. Always read the result: AI can get facts wrong.</p>
        </div>
      </dialog>
  </span>
</template>
