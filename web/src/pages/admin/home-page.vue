<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/cms');
const sections = ref([]);
const open = ref('');
const error = ref('');
const notice = ref('');
const adding = ref('');
watch(data, (d) => { if (d) sections.value = d.sections.map((s) => ({ ...s })); }, { immediate: true });

const label = (type) => data.value?.sectionTypes?.[type]?.label || type;
const has = (s, field) => data.value?.sectionTypes?.[s.type]?.fields.includes(field);
const move = (i, d) => { const j = i + d; if (j < 0 || j >= sections.value.length) return; [sections.value[i], sections.value[j]] = [sections.value[j], sections.value[i]]; };
function add() {
  if (!adding.value) return;
  const id = `${adding.value}-${Date.now().toString(36).slice(-4)}`;
  sections.value.push({ id, type: adding.value, enabled: true, eyebrow: '', title: '', text: '', badge: '', image: '', button_label: '', button_url: '', count: 3 });
  open.value = id; adding.value = '';
}
async function save() {
  error.value = ''; notice.value = '';
  try { await adminFetch('/api/admin/cms/home-sections', { method: 'PUT', body: { sections: sections.value } }); notice.value = 'Saved. The home page updates within a minute.'; await load(); } catch (e) { error.value = errorText(e); }
}
async function reset() {
  if (!window.confirm('Put every section back to the original order and wording?')) return;
  await adminFetch('/api/admin/cms/home-sections/reset', { method: 'POST' });
  notice.value = 'Restored the original layout';
  await load();
}
const { density } = useDensity();
const current = computed(() => sections.value.find((s) => s.id === open.value));
const editor = ref(null);
async function edit(id) {
  open.value = open.value === id ? '' : id;
  await nextTick();
  editor.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const sectionIcons = { services: 'building', projects: 'image', clients: 'users', estimator: 'calculator', banner: 'image', expertise: 'star', aboutpanel: 'file', stats: 'chart', map: 'map', field: 'image', process: 'list', testimonials: 'message', cta: 'megaphone', contact: 'mail', faq: 'message', blog: 'pencil', why: 'check', industries: 'building', values: 'shield' };
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Home page</template>
      <template #about>Select a card to edit a section. Use the arrows to reorder, then Save changes. The home page file sets its own order.<br> The hero at the top is edited in <RouterLink to="/admin/content/pages" class="link">Pages</RouterLink> (the page called "Building spaces that last"). Cards, projects, reviews and posts inside the sections are managed in their own areas of the dashboard.</template>
      <div class="flex gap-2"><a href="/" target="_blank" class="btn-line"><Icon name="eye" class="size-4" />View home page</a><button type="button" class="btn-dark" @click="save"><Icon name="save" class="size-4" />Save changes</button></div>
    </DashHero>
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />

    <!-- ═══════════════ EDITOR OF THE CHOSEN SECTION ═══════════════ -->
    <section v-if="current" ref="editor" class="panel !border-[var(--adm-accent)]">
      <div v-for="s in [current]" :key="s.id">
        <div class="mb-3 flex items-center justify-between gap-3 border-b border-[var(--adm-line)] pb-2">
          <h2 class="section-title"><Icon name="pencil" class="size-4" />{{ label(s.type) }}</h2>
          <div class="flex gap-2"><button type="button" class="btn-dark" @click="save"><Icon name="save" class="size-4" />Save changes</button><button type="button" class="btn-line" @click="open = ''"><Icon name="close" class="size-4" />Close</button></div>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <FormField v-if="has(s, 'eyebrow')" v-model="s.eyebrow" label="Small heading" optional />
          <FormField v-if="has(s, 'title')" v-model="s.title" label="Heading" />
          <FormField v-if="has(s, 'text')" v-model="s.text" label="Text" as="textarea" rows="3" optional class="sm:col-span-2" />
          <FormField v-if="has(s, 'badge')" v-model="s.badge" label="Badge text" optional />
          <FormField v-if="has(s, 'button_label')" v-model="s.button_label" label="Button text" optional />
          <FormField v-if="has(s, 'button_url')" v-model="s.button_url" label="Button link" optional placeholder="/projects" />
          <ImagePicker v-if="has(s, 'image')" v-model="s.image" label="Background photo" class="sm:col-span-2" />
          <FormField v-if="has(s, 'count')" v-model.number="s.count" label="How many items to show" type="number" min="1" max="12" />
          <p v-if="!data.sectionTypes[s.type].fields.length" class="text-sm text-ink-soft sm:col-span-2">This section has no text of its own. Its figures come from the database or from "Cards and blocks" (group: stats).</p>
        </div>
      </div>
    </section>

    <!-- ═══════════════ SECTIONS AS CARDS, IN THE ORDER OF THE DASHBOARD ═══════════════ -->
    <div v-if="data" class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-ink-soft">{{ sections.filter((s) => s.enabled).length }} of {{ sections.length }} sections shown</p>
      <DensityPicker />
    </div>
    <ol v-if="data" class="dash-grid" :data-cols="density">
      <li v-for="(s, i) in sections" :key="s.id" class="mini-card" :class="[!s.enabled && 'opacity-60', open === s.id && '!border-[var(--adm-accent)]']">
        <button type="button" class="flex w-full grow flex-col text-left" :aria-expanded="open === s.id" @click="edit(s.id)">
          <span class="mini-shot">
            <img v-if="s.image" :src="s.image.replace('-1280.webp', '-640.webp')" alt="" loading="lazy" class="size-full object-cover">
            <Icon v-else :name="sectionIcons[s.type] || 'file'" class="size-6" />
          </span>
          <span class="block p-2.5">
            <span class="line-clamp-2 block text-xs leading-snug">{{ s.title || label(s.type).split(' (')[0] }}</span>
            <span class="mt-0.5 block truncate text-[11px] text-ink-soft" :title="label(s.type)">{{ i + 1 }}. {{ label(s.type).split(' (')[0] }}</span>
          </span>
        </button>
        <div class="mini-actions">
          <label class="mini-btn mr-auto cursor-pointer" title="Show on the home page"><input v-model="s.enabled" type="checkbox" :aria-label="`Show ${label(s.type)}`"></label>
          <button type="button" class="mini-btn" :disabled="i === 0" :aria-label="`Move ${label(s.type)} earlier`" title="Move earlier" @click="move(i, -1)"><Icon name="left" class="size-3.5" /></button>
          <button type="button" class="mini-btn" :disabled="i === sections.length - 1" :aria-label="`Move ${label(s.type)} later`" title="Move later" @click="move(i, 1)"><Icon name="right" class="size-3.5" /></button>
          <button type="button" class="mini-btn" :aria-label="`Edit ${label(s.type)}`" title="Edit" @click="edit(s.id)"><Icon name="pencil" class="size-3.5" /></button>
          <button v-if="sections.length > 1" type="button" class="mini-btn" :aria-label="`Remove ${label(s.type)}`" title="Remove" @click="sections.splice(i, 1)"><Icon name="trash" class="size-3.5" /></button>
        </div>
      </li>
    </ol>
    <div v-if="data" class="panel flex flex-wrap items-end gap-3">
      <label><span class="label">Add a section</span><select v-model="adding" class="input"><option value="">Choose…</option><option v-for="(t, k) in data.sectionTypes" :key="k" :value="k">{{ t.label }}</option></select></label>
      <button type="button" class="btn-line" :disabled="!adding" @click="add"><Icon name="plus" class="size-4" />Add</button>
      <button type="button" class="link ml-auto" @click="reset">Restore the original layout</button>
    </div>
  </div>
</template>
