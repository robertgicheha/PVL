<template>
  <Teleport to="body">
    <div v-if="index !== null" class="fixed inset-0 z-[90] flex flex-col bg-black/95 text-white" role="dialog" aria-modal="true" :aria-label="`Photo ${index + 1} of ${photos.length}`"
      @keydown.esc="close" @keydown.left="go(-1)" @keydown.right="go(1)" @touchstart.passive="touchStart" @touchend="touchEnd">
      <div class="flex items-center justify-between px-4 py-3 text-sm">
        <span>{{ index + 1 }} / {{ photos.length }}</span>
        <button ref="closer" type="button" class="grid size-11 place-items-center rounded-full hover:bg-white/10" aria-label="Close" @click="close">
          <svg viewBox="0 0 24 24" class="size-6" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="relative grid grow place-items-center overflow-hidden px-2 pb-6">
        <img :src="photos[index]" :alt="`${alt}, photo ${index + 1}`" class="max-h-full max-w-full object-contain" />
        <button v-if="photos.length > 1" type="button" class="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 max-sm:hidden" aria-label="Previous photo" @click="go(-1)">
          <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <button v-if="photos.length > 1" type="button" class="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 max-sm:hidden" aria-label="Next photo" @click="go(1)">
          <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// FULL-SCREEN PHOTO VIEWER. Swipe or use the arrow keys to move between photos.
import { nextTick, ref, watch } from 'vue';

const props = defineProps({ photos: { type: Array, default: () => [] }, alt: { type: String, default: '' } });
const index = defineModel({ type: [Number, null], default: null });
const closer = ref(null);
let opener = null;

watch(index, async (now, before) => {
  if (now !== null && before === null) {
    opener = document.activeElement;
    document.documentElement.style.overflow = 'hidden';
    await nextTick();
    closer.value?.focus();
  } else if (now === null) {
    document.documentElement.style.overflow = '';
    opener?.focus?.();
  }
});
const close = () => { index.value = null; };
const go = (step) => { index.value = (index.value + step + props.photos.length) % props.photos.length; };
let x0 = 0;
const touchStart = (e) => { x0 = e.touches[0].clientX; };
const touchEnd = (e) => {
  const dx = e.changedTouches[0].clientX - x0;
  if (Math.abs(dx) > 50 && props.photos.length > 1) go(dx < 0 ? 1 : -1);
};
</script>
