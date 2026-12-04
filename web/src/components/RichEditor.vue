<script setup>
// Lightweight visual editor with an HTML view. The API sanitises everything on save.
const model = defineModel({ type: String, default: '' });
const props = defineProps({ context: { type: String, default: '' } });
// A rewrite replaces the text; something new is added after what is already there.
async function fromAi(html) {
  const whole = !model.value.replace(/<[^>]+>/g, '').trim() || window.confirm('Replace the whole text with this?\n\nSelect Cancel to add it at the end instead.');
  model.value = whole ? html : `${model.value}${html}`;
  await nextTick();
  paint();
}
const area = ref(null);
const source = ref(false);
const imageOpen = ref(false);
let saved = null;

function sync() { model.value = area.value.innerHTML; }
function paint() { if (area.value && area.value.innerHTML !== model.value) area.value.innerHTML = model.value; }
onMounted(paint);
watch(() => model.value, () => { if (document.activeElement !== area.value) paint(); });
watch(source, async (value) => { if (!value) { await nextTick(); paint(); } });

function run(command, value) {
  area.value.focus();
  document.execCommand(command, false, value);
  sync();
}
function link() {
  const selection = window.getSelection();
  const range = selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
  const url = window.prompt('Link address (for example /services/waterproofing)');
  if (!url || !range) return;
  selection.removeAllRanges();
  selection.addRange(range);
  run('createLink', url);
}
function openImage() {
  const selection = window.getSelection();
  saved = selection.rangeCount && area.value.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null;
  imageOpen.value = true;
}
function insertImage(url) {
  if (!url) return;
  const alt = window.prompt('Describe this image') || '';
  const img = Object.assign(document.createElement('img'), { src: url, alt, loading: 'lazy' });
  if (saved) saved.insertNode(img);
  else area.value.appendChild(img);
  imageOpen.value = false;
  sync();
}
// Paste as plain text so Word and web formatting does not leak into the site.
function paste(event) {
  event.preventDefault();
  document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
}
const tools = [['Heading', () => run('formatBlock', 'h2')], ['Subheading', () => run('formatBlock', 'h3')], ['Paragraph', () => run('formatBlock', 'p')], ['Bold', () => run('bold')], ['Italic', () => run('italic')], ['Bullets', () => run('insertUnorderedList')], ['Numbers', () => run('insertOrderedList')], ['Link', link], ['Image', openImage]];
</script>

<template>
  <div class="rounded-xl border border-slate-400">
    <div class="flex flex-wrap gap-1 border-b border-line bg-mist p-1.5" role="toolbar" aria-label="Formatting">
      <button v-for="[label, action] in tools" :key="label" type="button" class="rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-white disabled:opacity-40" :disabled="source" @mousedown.prevent @click="action">{{ label }}</button>
      <AiButton class="ml-auto self-center" mode="html" label="Write with AI" :current="model" :context="context" @use="fromAi" />
      <button type="button" class="rounded-lg px-2.5 py-1.5 text-xs font-semibold" :aria-pressed="source" @click="source = !source">{{ source ? 'Visual editor' : 'HTML' }}</button>
    </div>
    <ImagePicker v-if="imageOpen" class="border-b border-line p-3" label="Image to insert" model-value="" @update:model-value="insertImage" />
    <textarea v-if="source" v-model="model" rows="20" aria-label="HTML source" class="w-full p-3 font-mono text-xs" />
    <div v-else ref="area" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Content" class="prose-pv max-h-[36rem] min-h-72 overflow-y-auto p-4" @input="sync" @paste="paste" />
  </div>
</template>
