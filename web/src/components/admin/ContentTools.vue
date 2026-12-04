<script setup>
// The bar above the page builder for editing what is inside a section without touching its layout.
const on = ref(true);
const { selected, info, hint, listen, clear, actions } = useContentEdit();
onMounted(() => listen(true));
watch(on, listen);

// A frame drawn over the selected item. It is separate from the page, so nothing extra is ever saved with it.
const box = ref(null);
let frame;
function follow() {
  const el = selected.value;
  const area = el?.isConnected && document.querySelector('.builder-frame')?.getBoundingClientRect();
  if (area) {
    const r = el.getBoundingClientRect();
    const top = Math.max(r.top, area.top);
    const height = Math.min(r.bottom, area.bottom) - top;
    box.value = height > 0 ? { top: `${top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${height}px` } : null;
  } else box.value = null;
  frame = requestAnimationFrame(follow);
}
onMounted(follow);
onBeforeUnmount(() => cancelAnimationFrame(frame));

const picking = ref(false);
const dialog = ref(null);
const media = ref([]);
async function loadMedia() {
  try { media.value = await adminFetch('/api/admin/media'); } catch (e) { toast.error(errorText(e)); }
}
async function openPictures() {
  picking.value = true;
  loadMedia();
  await nextTick();
  dialog.value?.showModal();
}
function choose(url) {
  dialog.value?.close();
  picking.value = false;
  actions.setImage(url);
}
</script>

<template>
  <div class="admin-ui flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b border-line !bg-[var(--adm-soft)] px-4 py-1.5 text-xs">
    <div class="segmented" role="group" aria-label="What clicking the page does">
      <button type="button" :class="on && 'is-on'" :aria-pressed="on" @click="on = true"><Icon name="pencil" class="size-3.5" />Edit content</button>
      <button type="button" :class="!on && 'is-on'" :aria-pressed="!on" @click="on = false"><Icon name="grid" class="size-3.5" />Design tools</button>
    </div>

    <p v-if="!on" class="text-ink-soft">The builder’s own tools are on. Its text editor and style panel can change how a section is laid out.</p>
    <p v-else-if="!info" class="text-ink-soft" role="status">{{ hint || 'Click any text and type. Click a picture to change it. The layout stays as it is.' }}</p>

    <template v-else>
      <span class="badge capitalize">{{ info.kind }}</span>
      <template v-if="info.image">
        <button type="button" class="ct" @click="openPictures"><Icon name="image" class="size-3.5" />Change picture</button>
        <input class="input ct-input" :value="info.image.alt" placeholder="Describe the picture" aria-label="Picture description" @change="actions.setAlt($event.target.value)">
      </template>
      <input v-if="info.link !== null" class="input ct-input" :value="info.link" placeholder="/contact" aria-label="Link address" @change="actions.setLink($event.target.value)">
      <AiButton v-if="info.plain" mode="text" :current="info.text" :context="info.kind" label="Rewrite with AI" @use="actions.setText" />
      <template v-if="!info.isBox">
        <button type="button" class="ct" @mousedown.prevent @click="actions.duplicate"><Icon name="plus" class="size-3.5" />Add another {{ info.kind }}</button>
        <button v-if="info.group" type="button" class="ct" @mousedown.prevent @click="actions.duplicateGroup"><Icon name="plus" class="size-3.5" />Add another {{ info.group }}</button>
        <button v-if="!info.image" type="button" class="ct" @mousedown.prevent @click="actions.addText"><Icon name="plus" class="size-3.5" />Add paragraph below</button>
        <button type="button" class="ct" aria-label="Move earlier" title="Move earlier" @mousedown.prevent @click="actions.move(-1)"><Icon name="left" class="size-3.5" /></button>
        <button type="button" class="ct" aria-label="Move later" title="Move later" @mousedown.prevent @click="actions.move(1)"><Icon name="right" class="size-3.5" /></button>
        <button type="button" class="ct" @mousedown.prevent @click="actions.remove"><Icon name="trash" class="size-3.5" />Remove {{ info.kind }}</button>
        <button v-if="info.group" type="button" class="ct" @mousedown.prevent @click="actions.removeGroup"><Icon name="trash" class="size-3.5" />Remove {{ info.group }}</button>
      </template>
      <button type="button" class="ct ml-auto" @mousedown.prevent @click="clear"><Icon name="check" class="size-3.5" />Done</button>
    </template>
  </div>

  <Teleport to="body">
    <div v-if="box" class="pointer-events-none fixed z-50 rounded-sm outline-2 outline-offset-2 outline-[#1470d6] outline-dashed" :style="box" aria-hidden="true" />
  </Teleport>

  <div v-if="picking" class="admin-ui !min-h-0 !bg-transparent">
    <dialog ref="dialog" class="ai-dialog" aria-label="Change picture" @close="picking = false" @click.self="dialog.close()">
    <div class="space-y-3 p-5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="section-title"><Icon name="image" class="size-5" />Change picture</h2>
        <button type="button" class="icon-btn !size-9" aria-label="Close" @click="dialog.close()"><Icon name="close" class="size-4" /></button>
      </div>
      <ImagePicker label="Upload a new picture" model-value="" @update:model-value="loadMedia" />
      <ImageStudio :title="info?.image?.alt || ''" :current="info?.image?.src || ''" @use="choose($event.url)" />
      <ul class="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto">
        <li v-for="m in media" :key="m.id">
          <button type="button" class="block w-full overflow-hidden rounded-lg border border-line" @click="choose(m.url)">
            <img :src="m.url.replace('-1280.webp', '-640.webp')" :alt="m.alt" class="aspect-square w-full object-cover" loading="lazy">
          </button>
        </li>
        <li v-if="!media.length" class="col-span-full text-sm text-ink-soft">No pictures yet. Upload one above.</li>
      </ul>
    </div>
    </dialog>
  </div>
</template>

<style scoped>
.ct { display: inline-flex; min-height: 2rem; align-items: center; gap: 0.35rem; border: 1px solid var(--adm-line); border-radius: 0.5rem; background: #fff; padding: 0.2rem 0.65rem; color: #0f172a; }
.ct:hover { border-color: #1470d6; color: #1470d6; }
.ct-input { min-height: 2rem !important; width: 14rem; padding-block: 0.2rem !important; font-size: 0.75rem; }
</style>
