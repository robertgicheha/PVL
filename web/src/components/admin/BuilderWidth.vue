<script setup>
// Buttons for the width of the page builder, and for working without the top bar of the browser.
const width = defineModel({ type: Number, default: 100 });
const full = ref(false);
const sync = () => { full.value = Boolean(document.fullscreenElement); };
async function toggle() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { toast.error('This browser does not allow full screen'); }
}
onMounted(() => document.addEventListener('fullscreenchange', sync));
onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', sync);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
});
</script>

<template>
  <div class="flex items-center gap-2">
    <div class="segmented" role="group" aria-label="Editor width">
      <button type="button" aria-label="Minimise the editor" title="Narrower" @click="width = Math.max(35, width - 15)"><Icon name="left" class="size-4" /></button>
      <button v-for="n in [50, 75, 100]" :key="n" type="button" :class="width === n && 'is-on'" :aria-pressed="width === n" @click="width = n">{{ n === 100 ? 'Full width' : `${n}%` }}</button>
      <button type="button" aria-label="Widen the editor" title="Wider" @click="width = Math.min(100, width + 15)"><Icon name="right" class="size-4" /></button>
    </div>
    <button type="button" class="btn-line !min-h-9 !py-1 text-xs" :aria-pressed="full" @click="toggle"><Icon name="monitor" class="size-4" />{{ full ? 'Exit full screen' : 'Full screen' }}</button>
  </div>
</template>
