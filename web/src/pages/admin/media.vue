<script setup>
// FILE MANAGER. Every upload, by type. Pictures become WebP (640 and 1280 px, location data removed); videos become
// WebM with an MP4 copy for older iPhones and a poster picture; PDFs and office documents are kept as they are.
import { toast } from '../../composables/useToast.js';

const kind = ref('');
const search = ref('');
const url = computed(() => `/api/admin/files?${new URLSearchParams({ ...(kind.value && { kind: kind.value }), ...(search.value && { q: search.value }) })}`);
const { data, error, load } = useAdminData(url, null);
let timer = 0;
watch(kind, () => load());
watch(search, () => { clearTimeout(timer); timer = setTimeout(load, 300); });

const TABS = [['', 'All files'], ['image', 'Photos'], ['video', 'Videos'], ['pdf', 'PDFs'], ['document', 'Documents']];
const count = (k) => {
  const rows = data.value?.counts || [];
  return k ? Number(rows.find((r) => r.kind === k)?.total || 0) : Number(data.value?.total?.total || 0);
};
const size = (n) => (!n ? '' : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const name = (u) => decodeURIComponent(String(u).split('/').pop());

// Uploading: several files at once; each is sent in turn.
const queue = ref([]);
const input = ref(null);
async function upload(files) {
  for (const file of files) {
    const item = reactive({ name: file.name, state: 'Uploading…' });
    queue.value.unshift(item);
    const body = new FormData();
    body.append('alt', file.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' '));
    body.append('file', file);
    try {
      const saved = await adminFetch('/api/admin/files', { method: 'POST', body, silent: true });
      item.state = saved.status === 'processing' ? 'Converting to WebM…' : 'Done';
    } catch (e) { item.state = errorText(e); item.failed = true; }
  }
  await load();
  if (input.value) input.value.value = '';
}
const dropping = ref(false);
function drop(e) { dropping.value = false; upload([...e.dataTransfer.files]); }

// Videos being converted: check again every few seconds.
let poll = 0;
watch(data, (v) => {
  clearTimeout(poll);
  if (v?.items?.some((m) => m.status === 'processing')) poll = setTimeout(load, 5000);
});
onBeforeUnmount(() => { clearTimeout(poll); clearTimeout(timer); });

const open = ref(null);
const edit = reactive({ title: '', caption: '', description: '', alt: '' });
const aiContext = computed(() => (open.value
  ? `A ${open.value.kind} file named "${name(open.value.url)}"${open.value.description ? `. It shows: ${open.value.description}` : ''}`
  : ''));
function show(m) {
  open.value = m;
  edit.title = m.title || m.alt || '';
  edit.caption = m.caption || '';
  edit.description = m.description || '';
  edit.alt = m.alt || '';
}
function fillFromAi(r) {
  for (const key of ['title', 'caption', 'description', 'alt']) if (r?.[key]) edit[key] = r[key];
}
async function saveMeta() {
  const saved = await adminFetch(`/api/admin/files/${open.value.id}`, { method: 'PATCH', body: { ...edit } });
  Object.assign(open.value, saved);
  toast.success('Saved');
}
async function remove(m) {
  if (!window.confirm(`Delete ${name(m.url)}? Pages that use it will show a broken link.`)) return;
  await adminFetch(`/api/admin/files/${m.id}`, { method: 'DELETE' });
  open.value = null;
  await load();
}
async function copy(link) {
  try { await navigator.clipboard.writeText(location.origin + link); toast.success('Link copied'); } catch { toast.error('The link could not be copied'); }
}
const thumb = (m) => (m.kind === 'image' ? m.url.replace('-1280.webp', '-640.webp') : m.kind === 'video' && m.status === 'ready' ? m.poster : '');
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>File manager</template>
      <template #about>Pictures are converted to WebP and videos to WebM automatically.</template>
    </DashHero>
    <ToastOn type="error" :text="error" />

    <section class="panel space-y-3" :class="dropping && 'ring-2 ring-[var(--series-1)]'" @dragover.prevent="dropping = true" @dragleave="dropping = false" @drop.prevent="drop">
      <h2>Upload</h2>
      <p class="text-sm text-ink-soft">Drop files here or choose them: photos (JPG, PNG, HEIC, WebP), videos (MP4, MOV, WebM, up to 300 MB), PDFs and office documents.</p>
      <input ref="input" type="file" multiple aria-label="Files to upload" class="text-sm" @change="upload([...$event.target.files])">
      <ul v-if="queue.length" class="space-y-1 text-sm">
        <li v-for="(q, i) in queue.slice(0, 8)" :key="i" class="flex justify-between gap-3"><span class="truncate">{{ q.name }}</span><span :class="q.failed ? 'text-red-700' : 'text-ink-soft'">{{ q.state }}</span></li>
      </ul>
    </section>

    <div class="flex flex-wrap items-center gap-3">
      <nav aria-label="File types" class="flex flex-wrap gap-1.5">
        <button v-for="[k, label] in TABS" :key="k" type="button" class="rounded-lg px-3 py-1.5 text-sm font-semibold" :class="kind === k ? 'bg-[var(--series-1)] text-white' : 'border border-[var(--adm-line)]'" :aria-pressed="kind === k" @click="kind = k">
          {{ label }} <span class="opacity-75">{{ count(k) }}</span>
        </button>
      </nav>
      <input v-model="search" type="search" class="input !w-56" placeholder="Search by name" aria-label="Search files">
      <span v-if="data?.total?.bytes" class="text-xs text-ink-soft">{{ size(Number(data.total.bytes)) }} in total</span>
    </div>

    <ul v-if="data" class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
      <li v-for="m in data.items" :key="m.id">
        <button type="button" class="panel group flex h-full w-full flex-col !p-0 text-left" @click="show(m)">
          <span class="relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-t-[inherit] bg-mist">
            <img v-if="thumb(m)" :src="thumb(m)" alt="" loading="lazy" class="size-full object-cover">
            <span v-else class="text-lg font-extrabold uppercase text-ink-soft">{{ m.kind === 'document' ? name(m.url).split('.').pop() : m.kind }}</span>
            <span v-if="m.kind === 'video'" class="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">{{ m.status === 'processing' ? 'Converting…' : m.status === 'failed' ? 'Failed' : 'WebM' }}</span>
          </span>
          <span class="block p-3">
            <span class="block truncate text-sm font-semibold">{{ m.title || m.alt || name(m.url) }}</span>
            <span class="block text-xs text-ink-soft">{{ size(m.size) }}<template v-if="m.created_at"> · {{ dateTime(m.created_at) }}</template></span>
          </span>
        </button>
      </li>
      <li v-if="!data.items.length" class="col-span-full text-sm text-ink-soft">No files here yet.</li>
    </ul>

    <!-- One file -->
    <div v-if="open" class="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" :aria-label="open.alt || name(open.url)" @click.self="open = null" @keydown.esc="open = null">
      <div class="panel max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto">
        <div class="flex items-start justify-between gap-3">
          <h2 class="break-all">{{ open.title || open.alt || name(open.url) }}</h2>
          <button type="button" class="icon-btn" aria-label="Close" @click="open = null"><Icon name="close" class="size-5" /></button>
        </div>
        <img v-if="open.kind === 'image'" :src="open.url" :alt="open.alt" class="max-h-[50vh] w-full rounded-lg object-contain bg-mist">
        <video v-else-if="open.kind === 'video' && open.status === 'ready'" controls playsinline :poster="open.poster" class="max-h-[50vh] w-full rounded-lg bg-black">
          <source :src="open.url" type="video/webm"><source v-if="open.fallback" :src="open.fallback" type="video/mp4">
        </video>
        <p v-else-if="open.kind === 'video'" class="rounded-lg bg-mist p-4 text-sm">{{ open.status === 'failed' ? `Conversion failed: ${open.error || 'unknown error'}` : 'This video is still being converted.' }}</p>
        <iframe v-else-if="open.kind === 'pdf'" :src="open.url" title="PDF preview" class="h-[50vh] w-full rounded-lg border border-[var(--adm-line)]"></iframe>
        <form class="space-y-3 rounded-lg border border-[var(--adm-line)] p-3" @submit.prevent="saveMeta">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="section-title !text-base">Search and caption details</h3>
            <AiButton mode="media" :current="edit.description" :context="aiContext" label="Write with AI" @use="fillFromAi" />
          </div>
          <FormField v-model="edit.title" label="Name (short title)" maxlength="200" />
          <FormField v-model="edit.caption" label="Caption (shown under the media)" maxlength="300" optional />
          <FormField v-model="edit.description" label="Description (what it shows, for search)" as="textarea" maxlength="1000" optional />
          <FormField v-model="edit.alt" label="Alt text (what a screen reader says)" maxlength="300" />
          <button class="btn-dark">Save details</button>
        </form>
        <dl class="grid gap-1 text-sm sm:grid-cols-2">
          <div><dt class="inline text-ink-soft">Type: </dt><dd class="inline">{{ open.kind }} {{ open.mime ? `(${open.mime})` : '' }}</dd></div>
          <div><dt class="inline text-ink-soft">Size: </dt><dd class="inline">{{ size(open.size) }}</dd></div>
          <div v-if="open.uploader"><dt class="inline text-ink-soft">Uploaded by: </dt><dd class="inline">{{ open.uploader }}</dd></div>
          <div v-if="open.created_at"><dt class="inline text-ink-soft">Date: </dt><dd class="inline">{{ dateTime(open.created_at) }}</dd></div>
        </dl>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn-line" @click="copy(open.url)"><Icon name="copy" class="size-4" />Copy link</button>
          <button v-if="open.fallback" type="button" class="btn-line" @click="copy(open.fallback)"><Icon name="copy" class="size-4" />Copy MP4 link</button>
          <a :href="open.url" target="_blank" rel="noopener" class="btn-line"><Icon name="external" class="size-4" />Open</a>
          <button type="button" class="btn-line !text-red-700" @click="remove(open)"><Icon name="trash" class="size-4" />Delete</button>
        </div>
      </div>
    </div>
  </div>
</template>
