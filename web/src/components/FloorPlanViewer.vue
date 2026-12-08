<template>
  <div class="floor-viewer">
    <!-- Views: live 3D, the recorded animation, the rendered plan and the drawing. Only views that exist are listed. -->
    <div v-if="views.length > 1" role="tablist" aria-label="Plan views" class="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      <button v-for="v in views" :key="v.id" type="button" role="tab" :aria-selected="view === v.id" class="shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors"
        :class="view === v.id ? 'border-primary bg-primary text-white' : 'border-white/30 text-white hover:border-white'" @click="view = v.id">{{ v.label }}</button>
    </div>

    <div class="relative overflow-hidden rounded-lg bg-[var(--st-deep)] shadow-2xl ring-1 ring-white/10">
      <!-- Live 3D view -->
      <div v-show="view === 'live'" ref="box" class="relative aspect-[4/3] touch-pan-y select-none sm:aspect-video" :class="dragging ? 'cursor-grabbing' : 'cursor-grab'"
        @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @pointerleave="up">
        <canvas ref="canvas" class="absolute inset-0 size-full" role="img" :aria-label="`3D view of the floor plan of ${title}`"></canvas>
        <p v-if="state === 'loading'" class="absolute inset-0 grid place-items-center text-sm text-white/80">Preparing the 3D view…</p>
        <p v-else-if="state === 'failed'" class="absolute inset-0 grid place-items-center px-6 text-center text-sm text-white/80">The 3D view could not be shown on this device. See the floor plan tab.</p>
        <div v-if="state === 'ready'" class="absolute bottom-3 right-3 flex gap-2">
          <button type="button" class="grid size-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur hover:bg-black/65" :aria-label="paused ? 'Play' : 'Pause'" @click.stop="toggle">
            <svg v-if="paused" viewBox="0 0 24 24" class="size-4" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
            <svg v-else viewBox="0 0 24 24" class="size-4" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>
          </button>
          <button type="button" class="grid size-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur hover:bg-black/65" aria-label="Replay from the start" @click.stop="replay">
            <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
          </button>
        </div>
        <p v-if="state === 'ready'" class="pointer-events-none absolute bottom-4 left-4 text-[11px] text-white/70">Drag to turn</p>
      </div>

      <!-- Recorded animation -->
      <video v-if="view === 'video' && plan.video" class="aspect-[4/3] w-full bg-black object-contain sm:aspect-video" controls playsinline preload="metadata" :poster="plan.poster || undefined">
        <source :src="plan.video" type="video/webm" />
        <source v-if="plan.videoMp4" :src="plan.videoMp4" type="video/mp4" />
      </video>

      <!-- Still pictures -->
      <a v-for="img in stills" v-show="view === img.id" :key="img.id" :href="big(img.src)" target="_blank" rel="noopener" class="block bg-white">
        <img :src="img.src" :srcset="srcset(img.src)" sizes="(min-width: 1152px) 1100px, 100vw" :alt="img.alt" width="1280" height="540" loading="lazy" class="max-h-[75vh] w-full object-contain" />
        <span class="sr-only">Open full size</span>
      </a>
    </div>
  </div>
</template>

<script setup>
// THE PROJECT PLAN IN 3D. Plays the floor-plan animation live on a canvas (composables/floorPlanScene.js), and shows
// the recorded video and the plan pictures uploaded in Dashboard > Projects > Floor plan.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { TIMELINE, drawFrame, loadImage, prepare, sceneColours } from '../composables/floorPlanScene.js';

const props = defineProps({ plan: { type: Object, required: true }, title: { type: String, default: '' } });

const big = (src) => (src?.endsWith('-1280.webp') ? src.replace('-1280.webp', '-2400.webp') : src);
const srcset = (src) => (src?.endsWith('-1280.webp') ? `${src.replace('-1280.webp', '-640.webp')} 640w, ${src} 1280w` : undefined);

const canLive = computed(() => Boolean(props.plan.render || props.plan.drawing));
const stills = computed(() => [
  props.plan.render && { id: 'render', label: 'Floor plan', src: props.plan.render, alt: `Rendered floor plan of ${props.title}` },
  props.plan.drawing && { id: 'drawing', label: 'Drawing', src: props.plan.drawing, alt: `Floor plan drawing of ${props.title}` },
  !props.plan.render && props.plan.view3d && { id: 'view3d', label: '3D view', src: props.plan.view3d, alt: `3D view of ${props.title}` },
].filter(Boolean));
const views = computed(() => [
  canLive.value && { id: 'live', label: '3D view' },
  props.plan.video && { id: 'video', label: 'Video' },
  ...stills.value,
].filter(Boolean));
const view = ref(views.value[0]?.id);

const box = ref(null);
const canvas = ref(null);
const state = ref('idle');
const paused = ref(false);
const dragging = ref(false);
let prepared = null;
let ctx = null;
let raf = 0;
let t = 0;
let last = 0;
let angle = 0;
let visible = false;
let colours = null;
let observer = null;
let resizer = null;
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

async function start() {
  if (state.value !== 'idle' || !canLive.value) return;
  state.value = 'loading';
  try {
    // Phones get the 1280 px pictures; larger screens the sharper 2400 px ones when they exist.
    const wide = innerWidth > 900;
    const get = async (src) => {
      if (!src) return null;
      if (wide && big(src) !== src) { try { return await loadImage(big(src)); } catch { /* fall back */ } }
      return loadImage(src);
    };
    const [render, drawing] = await Promise.all([get(props.plan.render), get(props.plan.drawing)]);
    prepared = prepare({ render: render || drawing, drawing: drawing || render, threshold: props.plan.threshold, wall: props.plan.wall, maxSize: wide ? 1600 : 1000 });
    colours = sceneColours();
    ctx = canvas.value.getContext('2d');
    size();
    state.value = 'ready';
    t = still ? TIMELINE.live : 0;
    paused.value = still;
    frame(performance.now());
  } catch (e) {
    console.warn(e);
    state.value = 'failed';
  }
}

function size() {
  if (!canvas.value) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.value.width = Math.round(canvas.value.clientWidth * ratio);
  canvas.value.height = Math.round(canvas.value.clientHeight * ratio);
  if (state.value === 'ready' && !raf) paint();
}

function paint() {
  if (!ctx || !prepared) return;
  const W = canvas.value.clientWidth;
  const narrow = W < 560;
  drawFrame(ctx, {
    t, prepared, width: W, height: canvas.value.clientHeight, ratio: canvas.value.width / W,
    height3d: props.plan.height, colours, angle, light: narrow,
    ...(narrow && { turn: -0.22, orbit: 0.16 }),
    rooms: (props.plan.rooms || []).map((r) => (narrow ? { ...r, note: '' } : r)),
  });
}

function frame(now) {
  raf = 0;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused.value && !dragging.value) t += dt;
  paint();
  if (visible && !paused.value && view.value === 'live') raf = requestAnimationFrame(frame);
}

function run() {
  if (!raf && state.value === 'ready') { last = performance.now(); raf = requestAnimationFrame(frame); }
}
function stop() { cancelAnimationFrame(raf); raf = 0; }
function toggle() { paused.value = !paused.value; if (paused.value) stop(); else run(); }
function replay() { t = 0; paused.value = false; run(); }

// Dragging turns the plan (after the camera has tilted).
let lastX = 0;
function down(e) {
  if (state.value !== 'ready' || e.pointerType === 'touch' && e.isPrimary === false) return;
  dragging.value = true;
  lastX = e.clientX;
  if (t < TIMELINE.orbitStart) t = TIMELINE.orbitStart;
}
function move(e) {
  if (!dragging.value) return;
  angle += (e.clientX - lastX) * 0.008;
  lastX = e.clientX;
  if (!raf) paint();
}
function up() { dragging.value = false; }

watch(view, (v) => { if (v === 'live') { if (state.value === 'idle') start(); else run(); } else stop(); });

onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && view.value === 'live') { start(); run(); } else stop();
  }, { rootMargin: '200px' });
  if (box.value) observer.observe(box.value);
  resizer = new ResizeObserver(() => size());
  if (canvas.value) resizer.observe(canvas.value);
});
onBeforeUnmount(() => { stop(); observer?.disconnect(); resizer?.disconnect(); });
</script>
