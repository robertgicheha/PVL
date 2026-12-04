<script setup>
// Find a free picture on the internet, or design a featured image from the title. Both are saved to the media library.
const props = defineProps({ title: { type: String, default: '' }, category: { type: String, default: '' }, current: { type: String, default: '' } });
const emit = defineEmits(['use']);
const tab = ref('');
const query = ref('');
const results = ref([]);
const busy = ref('');

function toggle(name) {
  tab.value = tab.value === name ? '' : name;
  if (tab.value === 'find' && !query.value) query.value = props.category || 'construction site';
}
async function work(key, job) {
  busy.value = key;
  try { await job(); } catch (e) { toast.error(errorText(e)); } finally { busy.value = ''; }
}
const search = () => work('search', async () => {
  results.value = await adminFetch(`/api/admin/studio/images?q=${encodeURIComponent(query.value)}`);
  if (!results.value.length) toast.error('No free pictures matched. Try other words.');
});
const pick = (r) => work(r.url, async () => {
  const saved = await adminFetch('/api/admin/studio/images/import', { method: 'POST', body: { ...r, alt: props.title || r.title } });
  emit('use', saved);
  tab.value = '';
});
const design = (usePhoto) => work('design', async () => {
  emit('use', await adminFetch('/api/admin/studio/images/design', { method: 'POST', body: { title: props.title, category: props.category, photo: usePhoto ? props.current : '' } }));
});
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn-line !min-h-9 !py-1 text-xs" :aria-expanded="tab === 'find'" @click="toggle('find')"><Icon name="search" class="size-4" />Find a free picture</button>
      <button type="button" class="btn-line !min-h-9 !py-1 text-xs" :disabled="!title || busy === 'design'" @click="design(false)"><Icon name="spark" class="size-4" />{{ busy === 'design' ? 'Designing…' : 'Design from title' }}</button>
      <button v-if="current" type="button" class="btn-line !min-h-9 !py-1 text-xs" :disabled="!title || busy === 'design'" @click="design(true)"><Icon name="image" class="size-4" />Add title to this photo</button>
    </div>
    <div v-if="tab === 'find'" class="space-y-2 rounded-lg border border-[var(--adm-line)] p-3">
      <div class="flex gap-2">
        <input v-model="query" type="search" class="input" aria-label="Search free pictures" placeholder="roof waterproofing" @keydown.enter.prevent="search">
        <button type="button" class="btn-brand" :disabled="busy === 'search'" @click="search">{{ busy === 'search' ? '…' : 'Search' }}</button>
      </div>
      <p class="text-[11px] text-ink-soft">From Openverse: pictures licensed for commercial use. The photographer and licence are kept in the picture's description.</p>
      <ul v-if="results.length" class="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
        <li v-for="r in results" :key="r.url">
          <button type="button" class="block w-full overflow-hidden rounded-lg border border-[var(--adm-line)] text-left" :disabled="Boolean(busy)" @click="pick(r)">
            <img :src="r.thumbnail" :alt="r.title" loading="lazy" referrerpolicy="no-referrer" class="aspect-video w-full object-cover">
            <span class="block truncate px-2 py-1 text-[10px] text-ink-soft">{{ busy === r.url ? 'Saving…' : `${r.creator || 'Unknown'} · ${r.license}` }}</span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
