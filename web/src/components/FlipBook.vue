<template>
  <div ref="root" data-readonly class="flipbook select-none" :class="{ 'is-full': full, 'is-css-full': cssFull }">
    <!-- The book: two pages side by side on wide screens (the cover on its own), one page on phones. -->
    <div ref="stage" class="relative mx-auto flex items-center justify-center" :style="{ maxWidth: spread ? `${pageWidth * 2}px` : `${pageWidth}px` }"
      tabindex="0" role="region" :aria-roledescription="'book'" :aria-label="`${title}: use the arrow keys to turn the pages`"
      @keydown.right.prevent="next" @keydown.left.prevent="prev" @pointerdown="swipeStart" @pointerup="swipeEnd">
      <div class="book relative w-full" :style="{ aspectRatio: spread ? `${ratio * 2}` : `${ratio}` }">
        <span class="pointer-events-none absolute bottom-2 right-2 z-10 rounded bg-black/40 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-white/80">Pawil Ventures · view only</span>
        <p v-if="state !== 'ready'" class="absolute inset-0 grid place-items-center rounded bg-white/5 px-6 text-center text-sm" :class="dark || full ? 'text-blue-100' : 'text-muted-foreground'">
          <span v-if="state === 'failed'">The document could not be shown here. <a :href="url" target="_blank" rel="noopener" class="font-semibold underline">Open it in a new tab</a>.</span>
          <span v-else>Opening the document…</span>
        </p>
        <template v-else>
          <!-- Left and right pages under the turning leaf -->
          <div v-if="spread" class="page left" :class="!under.left && 'is-empty'" @click="prev">
            <img v-if="under.left" :src="image(under.left)" :alt="`Page ${under.left}`" draggable="false" />
          </div>
          <div class="page right" :class="[!spread && 'single', !under.right && 'is-empty']" @click="next">
            <img v-if="under.right" :src="image(under.right)" :alt="`Page ${under.right}`" draggable="false" />
          </div>
          <!-- The leaf being turned: front is the page lifting, back is the page landing -->
          <div v-if="leaf" class="leaf" :class="[leaf.dir, !spread && 'single', leaf.go && 'go']" aria-hidden="true">
            <div class="face front"><img v-if="leaf.front" :src="image(leaf.front)" alt="" draggable="false" /></div>
            <div class="face back"><img v-if="leaf.back" :src="image(leaf.back)" alt="" draggable="false" /></div>
          </div>
          <span v-if="spread" class="spine" aria-hidden="true"></span>
        </template>
      </div>
    </div>

    <!-- Controls -->
    <div class="mt-4 flex flex-wrap items-center justify-center gap-3" :class="dark ? 'text-white' : 'text-foreground'">
      <button type="button" class="turn-btn" :disabled="!canPrev" aria-label="Previous page" @click="prev"><Icon name="left" class="size-4" /></button>
      <p class="min-w-[9rem] text-center text-xs font-semibold tabular-nums" aria-live="polite">{{ label }}</p>
      <button type="button" class="turn-btn" :disabled="!canNext" aria-label="Next page" @click="next"><Icon name="right" class="size-4" /></button>
      <button type="button" class="turn-btn" :aria-label="full ? 'Leave full screen' : 'Read full screen'" @click="toggleFull">
        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path v-if="!full" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /><path v-else d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
      </button>
    </div>
  </div>
</template>

<script setup>
// A PDF you read by turning pages, like a printed brochure. Used for the company profile on the About and Why us
// pages. Pages are drawn by PDF.js only when the book is near the screen, then kept as pictures. Click or tap the
// right page (or swipe, or press the arrow keys) to turn forward; the left page to go back.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { openPdf, renderPage } from '../composables/usePdf.js';
import { useDeterrence } from '../composables/useDeterrence.js';

const props = defineProps({
  url: { type: String, required: true },
  title: { type: String, default: 'Document' },
  dark: { type: Boolean, default: false }, // on a grey band
});
useDeterrence();

const root = ref(null);
const stage = ref(null);
const state = ref('idle');
const pages = ref(0);
const ratio = ref(0.707); // page width / height (A4 until the PDF says otherwise)
const spread = ref(true);
const full = ref(false);
const cssFull = ref(false);
const pageWidth = ref(464);
const images = reactive({});
const view = ref(0); // which spread (or which page, on phones)
const leaf = ref(null);
let doc = null;
let width = 600;
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Spread 0 is the cover alone on the right; then 2–3, 4–5… On phones, view n is page n + 1.
const pair = (v) => (spread.value ? (v === 0 ? { left: 0, right: 1 } : { left: 2 * v, right: 2 * v + 1 <= pages.value ? 2 * v + 1 : 0 }) : { left: 0, right: v + 1 });
const last = computed(() => (spread.value ? Math.floor(pages.value / 2) : pages.value - 1));
const current = computed(() => pair(view.value));
const under = computed(() => {
  if (!leaf.value) return current.value;
  const target = pair(leaf.value.to);
  // While turning forward the new right page shows underneath; turning back, the new left page.
  return leaf.value.dir === 'forward' ? { left: current.value.left, right: target.right } : { left: target.left, right: current.value.right };
});
const canPrev = computed(() => state.value === 'ready' && view.value > 0 && !leaf.value);
const canNext = computed(() => state.value === 'ready' && view.value < last.value && !leaf.value);
const label = computed(() => {
  if (state.value !== 'ready') return '';
  const { left, right } = current.value;
  const shown = [left, right].filter(Boolean);
  return shown.length > 1 ? `Pages ${shown[0]}–${shown[1]} of ${pages.value}` : `Page ${shown[0]} of ${pages.value}`;
});

const image = (n) => (images[n] && images[n] !== 'pending' ? images[n] : undefined);
async function draw(n) {
  if (!doc || n < 1 || n > pages.value || images[n]) return;
  images[n] = 'pending';
  try {
    const canvas = await renderPage(doc, n, width);
    images[n] = canvas.toDataURL('image/webp', 0.85);
  } catch { delete images[n]; }
}
// The pages on screen first, then the ones a turn away.
async function prepare(v) {
  const near = [v, v + 1, v - 1, v + 2].filter((x) => x >= 0 && x <= last.value).flatMap((x) => Object.values(pair(x)));
  for (const n of [...new Set(near)].filter(Boolean)) await draw(n);
}

function measure() {
  if (!stage.value || !root.value) return;
  const pad = full.value ? 32 : 0;
  const box = Math.max(240, root.value.clientWidth - pad);
  spread.value = box >= (full.value ? 720 : 640);
  // In full screen the book and its controls must both fit the viewport height (book height = pageWidth / ratio).
  const available = full.value ? Math.max(280, (window.innerHeight || document.documentElement.clientHeight) - 132) : Infinity;
  const maxPage = full.value ? available * ratio.value : Infinity;
  const wanted = Math.max(140, Math.round(Math.min(spread.value ? Math.min(box, 928) / 2 : Math.min(box, 448), maxPage)));
  if (Math.abs(wanted - width) > 120) {
    // Much bigger or smaller than before: redraw sharper or lighter pictures.
    width = wanted;
    for (const k of Object.keys(images)) delete images[k];
  }
  width = wanted;
  pageWidth.value = wanted;
}

async function open() {
  if (state.value !== 'idle') return;
  state.value = 'loading';
  try {
    measure();
    doc = await openPdf(props.url);
    pages.value = doc.numPages;
    const first = (await doc.getPage(1)).getViewport({ scale: 1 });
    ratio.value = first.width / first.height;
    measure();
    await prepare(0);
    state.value = 'ready';
  } catch (e) {
    console.warn('FlipBook open failed', e);
    state.value = 'failed';
  }
}

function turn(to) {
  if (to < 0 || to > last.value || leaf.value || state.value !== 'ready') return;
  const dir = to > view.value ? 'forward' : 'back';
  prepare(to);
  if (still) { view.value = to; return; }
  const from = current.value;
  const target = pair(to);
  leaf.value = dir === 'forward'
    ? { dir, to, front: from.right, back: spread.value ? target.left : 0, go: false }
    : spread.value
      ? { dir, to, front: from.left, back: target.right, go: false }
      : { dir, to, front: target.right, back: 0, go: false }; // one page: the previous page swings back in on top
  requestAnimationFrame(() => requestAnimationFrame(() => { if (leaf.value) leaf.value.go = true; }));
  setTimeout(() => { view.value = to; leaf.value = null; }, 700);
}
const next = () => turn(view.value + 1);
const prev = () => turn(view.value - 1);

let startX = 0;
const swipeStart = (e) => { startX = e.clientX; };
function swipeEnd(e) {
  const dx = e.clientX - startX;
  if (Math.abs(dx) > 40) (dx > 0 ? next : prev)();
}

async function toggleFull() {
  if (full.value) {
    if (document.fullscreenElement === root.value) await document.exitFullscreen?.().catch(() => {});
    full.value = false;
    cssFull.value = false;
    measure();
    if (state.value === 'ready') prepare(view.value);
    return;
  }
  full.value = true;
  cssFull.value = false;
  try {
    if (root.value?.requestFullscreen) await root.value.requestFullscreen();
    else cssFull.value = true;
  } catch { cssFull.value = true; }
  await nextTick();
  measure();
  if (state.value === 'ready') prepare(view.value);
}
const onFull = () => {
  full.value = cssFull.value || document.fullscreenElement === root.value;
  measure();
  if (state.value === 'ready') prepare(view.value);
};

let observer = null;
let resizer = null;
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { open(); observer.disconnect(); } }, { rootMargin: '400px' });
  observer.observe(root.value);
  resizer = new ResizeObserver(() => {
    const wasSpread = spread.value;
    const page = Object.values(current.value).find(Boolean) || 1;
    measure();
    // Keep the same page in view when the book switches between one and two pages.
    if (wasSpread !== spread.value && state.value === 'ready') view.value = spread.value ? Math.floor(page / 2) : page - 1;
    if (state.value === 'ready') prepare(view.value);
  });
  resizer.observe(root.value);
  document.addEventListener('fullscreenchange', onFull);
});
onBeforeUnmount(() => { observer?.disconnect(); resizer?.disconnect(); document.removeEventListener('fullscreenchange', onFull); doc?.destroy?.(); });
</script>

<style scoped>
.book { perspective: 2200px; }
.page { position: absolute; top: 0; bottom: 0; width: 50%; overflow: hidden; background: #fff; cursor: pointer; box-shadow: 0 18px 40px -18px rgb(0 0 0 / 0.55); }
.page.left { left: 0; border-radius: 4px 0 0 4px; background-image: linear-gradient(270deg, rgb(0 0 0 / 0.12), transparent 8%); }
.page.right { right: 0; border-radius: 0 4px 4px 0; }
.page.single { width: 100%; border-radius: 4px; }
.page.is-empty { background: transparent; box-shadow: none; cursor: default; }
.page img, .face img { display: block; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.spine { position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; transform: translateX(-1px); background: linear-gradient(180deg, rgb(0 0 0 / 0.08), rgb(0 0 0 / 0.25), rgb(0 0 0 / 0.08)); pointer-events: none; }

/* The turning leaf: it sits over one page and rotates about the spine. */
.leaf { position: absolute; top: 0; bottom: 0; width: 50%; transform-style: preserve-3d; transition: transform 0.7s cubic-bezier(0.45, 0.05, 0.25, 1); z-index: 2; pointer-events: none; }
.leaf.forward { right: 0; transform-origin: left center; }
.leaf.back { left: 0; transform-origin: right center; }
.leaf.forward.go { transform: rotateY(-180deg); }
.leaf.back.go { transform: rotateY(180deg); }
.leaf.single { width: 100%; }
.leaf.single.back { left: 0; transform-origin: left center; transform: rotateY(-180deg); }
.leaf.single.back.go { transform: rotateY(0deg); }
.face { position: absolute; inset: 0; backface-visibility: hidden; background: #fff; overflow: hidden; box-shadow: 0 12px 30px -12px rgb(0 0 0 / 0.5); }
.face.back { transform: rotateY(180deg); }
.leaf.forward .face.front { background-image: linear-gradient(90deg, rgb(0 0 0 / 0.1), transparent 10%); }

.turn-btn { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; border-radius: 9999px; border: 1px solid currentColor; opacity: 0.85; }
.turn-btn:hover:not(:disabled) { opacity: 1; background: rgb(127 127 127 / 0.15); }
.turn-btn:disabled { opacity: 0.3; cursor: default; }
.flipbook.is-full { display: flex; flex-direction: column; justify-content: safe center; align-items: center; background: #2d2e2f; padding: 1rem; color: #fff; }
.flipbook.is-full.is-css-full { position: fixed; inset: 0; z-index: 1000; overflow: auto; }
.flipbook.is-full .turn-btn { color: #fff; }
</style>
