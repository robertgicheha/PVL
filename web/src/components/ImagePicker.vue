<script setup>
const model = defineModel({ type: String, default: '' });
defineProps({ label: { type: String, required: true } });
const emit = defineEmits(['alt']);
const items = ref(null);
const alt = ref('');
const input = ref(null);
const error = ref('');
const busy = ref(false);

async function browse() {
  items.value = items.value ? null : await adminFetch('/api/admin/media').catch((e) => { error.value = errorText(e); return null; });
}
async function upload() {
  const file = input.value.files[0];
  if (!file || !alt.value.trim()) {
    error.value = 'Choose an image and describe it first';
    return;
  }
  busy.value = true;
  error.value = '';
  const body = new FormData();
  body.append('alt', alt.value);
  body.append('file', file);
  try {
    const result = await adminFetch('/api/admin/media', { method: 'POST', body });
    emit('alt', result.alt);
    model.value = result.url;
    alt.value = '';
    input.value.value = '';
  } catch (e) { error.value = errorText(e); }
  busy.value = false;
}
function choose(item) {
  emit('alt', item.alt);
  model.value = item.url;
  items.value = null;
}
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="label">{{ label }}</legend>
    <div v-if="model" class="flex items-end gap-3"><img :src="model" alt="" class="h-24 rounded-lg object-cover"><button type="button" class="link" @click="model = ''">Remove</button></div>
    <div class="flex flex-wrap items-center gap-2">
      <input ref="input" type="file" accept="image/*" aria-label="Image file" class="text-sm">
      <input v-model="alt" class="input max-w-xs" placeholder="Describe the new image" aria-label="Image description">
      <button type="button" class="btn-line" :disabled="busy" @click="upload">Upload</button>
      <button type="button" class="link" @click="browse">{{ items ? 'Hide library' : 'Choose from library' }}</button>
    </div>
    <p v-if="error" role="alert" class="error-text">{{ error }}</p>
    <ul v-if="items" class="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
      <li v-for="item in items" :key="item.id"><button type="button" @click="choose(item)"><img :src="item.url.replace('-1280.webp', '-640.webp')" :alt="item.alt" class="size-24 rounded-lg object-cover"></button></li>
      <li v-if="!items.length" class="text-sm text-ink-soft">No uploads yet.</li>
    </ul>
  </fieldset>
</template>
