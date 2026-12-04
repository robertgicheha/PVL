<script setup>
// The frame around the page builder. It always fits the window, and its width can be changed: drag the handle on the
// right edge towards the left to minimise the editor, drag it back (or double-click it) for the full width.
const props = defineProps({ width: { type: Number, default: 100 } });
const emit = defineEmits(['update:width']);
const area = ref(null);
const dragging = ref(false);
const clamp = (value) => Math.round(Math.min(100, Math.max(35, value)));

function start(event) {
  dragging.value = true;
  event.target.setPointerCapture(event.pointerId);
}
function move(event) {
  if (!dragging.value) return;
  const box = area.value.getBoundingClientRect();
  emit('update:width', clamp(((event.clientX - box.left) / box.width) * 100));
}
const stop = () => { dragging.value = false; };
const nudge = (by) => emit('update:width', clamp(props.width + by));
</script>

<template>
  <div ref="area" class="builder-area relative flex min-h-0 grow bg-[#dfe6ee]" :class="dragging && 'cursor-col-resize select-none'">
    <div class="builder-frame min-w-0 overflow-hidden bg-white" :style="{ width: `${width}%` }">
      <slot />
    </div>
    <button type="button" class="builder-handle" :style="{ left: `min(${width}%, calc(100% - 0.75rem))` }" role="separator" aria-orientation="vertical"
      :aria-valuenow="width" aria-valuemin="35" aria-valuemax="100" aria-label="Editor width. Drag, or use the left and right arrow keys."
      title="Drag to change the width. Double-click for full width." @pointerdown="start" @pointermove="move" @pointerup="stop" @pointercancel="stop"
      @dblclick="emit('update:width', 100)" @keydown.left.prevent="nudge(-5)" @keydown.right.prevent="nudge(5)"><span /></button>
    <p v-if="width < 100" class="pointer-events-none absolute right-4 bottom-3 rounded-md bg-white/90 px-3 py-1.5 text-xs text-slate-700 shadow">Editor width {{ width }}%</p>
  </div>
</template>

<style>
/* The package sizes itself to the window; here it fills the frame, so nothing is cut off under the top bar. */
.builder-frame > *, .builder-frame > * > * { height: 100% !important; max-height: 100%; }
.builder-frame > * > * > * { min-width: 0 !important; max-width: 100% !important; }
.builder-frame > * > * > :first-child { flex: 0 0 3.25rem !important; height: 3.25rem !important; min-height: 0; }
.builder-frame > * > * > :nth-child(2) { flex: 1 1 0 !important; height: auto !important; min-height: 0; }
.builder-handle { position: absolute; top: 0; bottom: 0; z-index: 60; display: grid; width: 0.75rem; place-items: center; cursor: col-resize; touch-action: none; background: transparent; }
.builder-handle span { height: 3.5rem; width: 0.3rem; border-radius: 999px; background: #94a3b8; opacity: 0.8; }
.builder-handle:hover span, .builder-handle:focus-visible span { background: #1470d6; opacity: 1; }
</style>
