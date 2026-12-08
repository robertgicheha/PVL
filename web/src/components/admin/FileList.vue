<script setup>
// A list of documents for visitors to read or download (plans, specifications, certificates).
const model = defineModel({ type: Array, default: () => [] });
defineProps({ label: { type: String, required: true } });
const adding = ref('');
function add(file) {
  if (!file?.url || model.value.some((d) => d.url === file.url)) return;
  model.value.push({ url: file.url, kind: file.kind || '', size: file.size || 0, title: file.title || decodeURIComponent(file.url.split('/').pop()) });
  adding.value = '';
}
const move = (i, step) => { const [d] = model.value.splice(i, 1); model.value.splice(i + step, 0, d); };
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="label">{{ label }}</legend>
    <ul v-if="model.length" class="space-y-2">
      <li v-for="(d, i) in model" :key="d.url" class="flex flex-wrap items-center gap-2 rounded-xl bg-mist p-3">
        <span class="grid size-9 shrink-0 place-items-center rounded bg-white text-[10px] font-bold uppercase">{{ d.kind || 'file' }}</span>
        <input v-model="d.title" class="input min-w-48 grow" aria-label="Title shown to visitors" maxlength="160">
        <a :href="d.url" target="_blank" rel="noopener" class="link text-xs">Open</a>
        <button type="button" class="link text-xs" :disabled="i === 0" @click="move(i, -1)">Up</button>
        <button type="button" class="link text-xs" :disabled="i === model.length - 1" @click="move(i, 1)">Down</button>
        <button type="button" class="link text-xs" @click="model.splice(i, 1)">Remove</button>
      </li>
    </ul>
    <FileField v-model="adding" label="Add a document" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.dwg,.dxf,.zip,.csv,.txt" @picked="add" />
  </fieldset>
</template>
