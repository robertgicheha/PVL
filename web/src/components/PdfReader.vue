<template>
  <div ref="root" data-readonly class="relative select-none overflow-hidden rounded-lg border border-border bg-card shadow-sm" :class="full ? 'fixed inset-0 z-[80] flex flex-col rounded-none' : ''">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[var(--st-deep)] px-4 py-3 text-white">
      <p class="min-w-0 truncate text-sm font-semibold">{{ title }}<span v-if="pages" class="ml-2 font-normal text-white/70">· {{ pages }} page{{ pages === 1 ? '' : 's' }}</span></p>
      <div class="flex items-center gap-2">
        <span class="rounded bg-white/10 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/80">Read-only</span>
        <button type="button" class="rounded-md border border-white/30 px-3 py-1.5 text-xs font-semibold hover:border-white" @click="full = !full">{{ full ? 'Close' : 'Full screen' }}</button>
      </div>
    </div>
    <div ref="scroller" class="relative overflow-y-auto bg-[#e9ecec] p-3 sm:p-5" :class="full ? 'grow' : 'max-h-[80vh]'">
      <span class="pointer-events-none absolute inset-0 z-10 grid place-items-center" aria-hidden="true"><span class="-rotate-[30deg] text-2xl font-bold uppercase tracking-[0.3em] text-black/5 sm:text-4xl">Pawil Ventures</span></span>
      <p v-if="state === 'loading'" class="py-16 text-center text-sm text-muted-foreground">Opening the document…</p>
      <p v-else-if="state === 'failed'" class="py-16 text-center text-sm text-muted-foreground">This document cannot be shown here. <a :href="url" target="_blank" rel="noopener" class="font-semibold text-primary underline">Open it in a new tab</a>.</p>
      <div v-for="n in pages" :key="n" :data-page="n" class="relative mx-auto mb-4 max-w-4xl bg-white shadow last:mb-0" :style="{ aspectRatio: ratio }">
        <span class="sr-only">Page {{ n }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
// READS A PDF ON THE PAGE. Pages are drawn as they scroll into view, so long documents open quickly on phones.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { openPdf, renderPage } from '../composables/usePdf.js';
import { useDeterrence } from '../composables/useDeterrence.js';

const props = defineProps({ url: { type: String, required: true }, title: { type: String, default: 'Document' } });
useDeterrence();

const root = ref(null);
const scroller = ref(null);
const state = ref('idle');
const pages = ref(0);
const ratio = ref('210 / 297');
const full = ref(false);
let doc = null;
let watcher = null;
let starter = null;
const drawn = new Map(); // page box -> width drawn at

async function open() {
  if (state.value !== 'idle') return;
  state.value = 'loading';
  try {
    doc = await openPdf(props.url);
    const first = (await doc.getPage(1)).getViewport({ scale: 1 });
    ratio.value = `${first.width} / ${first.height}`;
    pages.value = doc.numPages;
    state.value = 'ready';
    await nextTick();
    watcher = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && draw(e.target)), { root: scroller.value, rootMargin: '600px 0px' });
    scroller.value.querySelectorAll('[data-page]').forEach((el) => watcher.observe(el));
  } catch (e) {
    console.warn(e);
    state.value = 'failed';
  }
}

async function draw(el) {
  const width = el.clientWidth;
  if (!width || drawn.get(el) >= width) return;
  drawn.set(el, width);
  const canvas = await renderPage(doc, Number(el.dataset.page), width);
  canvas.className = 'block size-full';
  canvas.setAttribute('aria-hidden', 'true');
  el.querySelector('canvas')?.remove();
  el.append(canvas);
}

// Full screen pages are wider: draw the visible ones again, sharper.
watch(full, async () => {
  document.documentElement.style.overflow = full.value ? 'hidden' : '';
  await nextTick();
  scroller.value?.querySelectorAll('[data-page]').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) draw(el);
  });
});

onMounted(() => {
  // Open the PDF only when the reader comes near the screen.
  starter = new IntersectionObserver(([e]) => { if (e.isIntersecting) { starter.disconnect(); open(); } }, { rootMargin: '400px' });
  starter.observe(root.value);
});
onBeforeUnmount(() => {
  starter?.disconnect();
  watcher?.disconnect();
  doc?.destroy();
  document.documentElement.style.overflow = '';
});
</script>
