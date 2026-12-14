<script setup>
// One uploaded file (a PDF, document, picture or video): upload a new one or choose it from the file manager.
// Emits the stored file's details ({ url, kind, size, alt }) so a parent can use them.
const model = defineModel({ type: String, default: '' });
const props = defineProps({
  label: { type: String, required: true },
  accept: { type: String, default: '' }, // e.g. "application/pdf"
  kind: { type: String, default: '' }, // file manager filter: image, video, pdf, document
  large: { type: Boolean, default: false }, // keep a 2400 px copy of pictures
});
const emit = defineEmits(['picked']);
const input = ref(null);
const busy = ref(false);
const error = ref('');
const library = ref(null);

async function upload() {
  const file = input.value?.files[0];
  if (!file) return;
  busy.value = true;
  error.value = '';
  const body = new FormData();
  body.append('alt', file.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' '));
  if (props.large) body.append('large', '1');
  body.append('file', file);
  try {
    const saved = await adminFetch('/api/admin/files', { method: 'POST', body });
    model.value = saved.url;
    emit('picked', { ...saved, size: saved.size || file.size, title: saved.title || saved.alt });
    input.value.value = '';
  } catch (e) { error.value = errorText(e); }
  busy.value = false;
}
async function browse() {
  if (library.value) { library.value = null; return; }
  const q = props.kind ? `?kind=${props.kind}` : '';
  library.value = (await adminFetch(`/api/admin/files${q}`).catch((e) => { error.value = errorText(e); return { items: [] }; })).items;
}
function choose(item) {
  model.value = item.url;
  emit('picked', { url: item.url, kind: item.kind, size: item.size, title: item.title || item.alt });
  library.value = null;
}
const name = (url) => decodeURIComponent(String(url).split('/').pop());
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="label">{{ label }}</legend>
    <p v-if="model" class="flex flex-wrap items-center gap-3 text-sm">
      <a :href="model" target="_blank" rel="noopener" class="link break-all">{{ name(model) }}</a>
      <button type="button" class="link" @click="model = ''">Remove</button>
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <input ref="input" type="file" :accept="accept" :aria-label="label" class="text-sm" @change="upload">
      <span v-if="busy" class="text-xs text-ink-soft">Uploading…</span>
      <button type="button" class="link" @click="browse">{{ library ? 'Hide file manager' : 'Choose from the file manager' }}</button>
    </div>
    <p v-if="error" role="alert" class="error-text">{{ error }}</p>
    <ul v-if="library" class="max-h-56 divide-y divide-[var(--adm-line)] overflow-y-auto rounded-lg border border-[var(--adm-line)] text-sm">
      <li v-for="item in library" :key="item.id">
        <button type="button" class="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-mist" @click="choose(item)">
          <img v-if="item.kind === 'image'" :src="item.url.replace('-1280.webp', '-640.webp')" alt="" class="size-10 rounded object-cover">
          <span v-else class="grid size-10 place-items-center rounded bg-mist text-[10px] font-bold uppercase">{{ item.kind }}</span>
          <span class="min-w-0 truncate">{{ item.title || item.alt || name(item.url) }}</span>
        </button>
      </li>
      <li v-if="!library.length" class="px-3 py-2 text-ink-soft">No files yet.</li>
    </ul>
  </fieldset>
</template>
