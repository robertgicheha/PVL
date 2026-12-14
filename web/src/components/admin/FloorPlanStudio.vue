<script setup>
// FLOOR PLAN STUDIO (Dashboard > Content > Projects > Floor plan).
// 1. Upload the plan PDF (visitors read it on the project page). 2. Cut the line drawing and the coloured plan out of the PDF or a
// picture. 3. Tune how walls are found and how tall they are. 4. Place room labels. 5. Make the animation: the 3D scene
// is played on a canvas and recorded to a WebM video in this browser; the server then makes WebM, MP4 and a poster.
import { TIMELINE, drawFrame, loadImage, maskPreview, photoSeconds, prepare, sceneColours } from '../../composables/floorPlanScene.js';
import { openPdf, renderPage } from '../../composables/usePdf.js';

const plan = defineModel({ type: Object, required: true });
const props = defineProps({ project: { type: Object, default: () => ({}) } });

// Every key the server keeps, so the template can bind to them.
const DEFAULTS = { file: '', drawing: '', render: '', view3d: '', video: '', videoMp4: '', poster: '', wall: 6, threshold: 150, height: 36, rooms: [], facts: [] };
if (!plan.value || typeof plan.value !== 'object' || Array.isArray(plan.value)) plan.value = { ...DEFAULTS };
for (const [k, v] of Object.entries(DEFAULTS)) if (plan.value[k] == null) plan.value[k] = Array.isArray(v) ? [] : v;

const big = (src) => (src?.endsWith('-1280.webp') ? src.replace('-1280.webp', '-2400.webp') : src);
const busy = ref('');
const error = ref('');

// ── 2. Cutting the drawing and the coloured plan out of a PDF page or a picture ──
const source = ref(null); // canvas holding the full-size page or picture
const sourceUrl = ref('');
const pdf = ref(null);
const pageNo = ref(1);
const box = ref(null); // selection in % of the source: { x, y, w, h }
let dragFrom = null;

async function openSource(file) {
  error.value = '';
  busy.value = 'Opening…';
  try {
    if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name || file)) {
      pdf.value = await openPdf(typeof file === 'string' ? file : URL.createObjectURL(file));
      pageNo.value = 1;
      await showPage();
    } else {
      pdf.value = null;
      const img = await loadImage(URL.createObjectURL(file));
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      setSource(c);
    }
  } catch (e) { error.value = `That file could not be opened (${e.message})`; }
  busy.value = '';
}
async function showPage() {
  busy.value = 'Drawing the page…';
  setSource(await renderPage(pdf.value, pageNo.value, 3200, 1));
  busy.value = '';
}
function setSource(canvas) {
  source.value = canvas;
  sourceUrl.value = canvas.toDataURL('image/jpeg', 0.8);
  box.value = null;
}
function pickFile(e) { const f = e.target.files[0]; if (f) openSource(f); e.target.value = ''; }

const pct = (e, el) => {
  const r = el.getBoundingClientRect();
  return [Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)), Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))];
};
function selStart(e) { dragFrom = pct(e, e.currentTarget); box.value = { x: dragFrom[0], y: dragFrom[1], w: 0, h: 0 }; e.currentTarget.setPointerCapture(e.pointerId); }
function selMove(e) {
  if (!dragFrom) return;
  const [x, y] = pct(e, e.currentTarget);
  box.value = { x: Math.min(x, dragFrom[0]), y: Math.min(y, dragFrom[1]), w: Math.abs(x - dragFrom[0]), h: Math.abs(y - dragFrom[1]) };
}
function selEnd() { dragFrom = null; }

async function uploadCanvas(canvas, name, alt) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const body = new FormData();
  body.append('alt', alt);
  body.append('large', '1');
  body.append('file', new File([blob], name, { type: 'image/png' }));
  return adminFetch('/api/admin/files', { method: 'POST', body, silent: true });
}
async function saveCut(target) {
  if (!source.value) return;
  const s = source.value;
  const b = box.value && box.value.w > 2 && box.value.h > 2 ? box.value : { x: 0, y: 0, w: 100, h: 100 };
  const c = document.createElement('canvas');
  c.width = Math.round((b.w / 100) * s.width); c.height = Math.round((b.h / 100) * s.height);
  c.getContext('2d').drawImage(s, (b.x / 100) * s.width, (b.y / 100) * s.height, c.width, c.height, 0, 0, c.width, c.height);
  busy.value = 'Saving the picture…';
  try {
    const title = props.project.title || 'Project';
    const saved = await uploadCanvas(c, `${slugText(title)}-${target}.png`, target === 'drawing' ? `Floor plan drawing of ${title}` : `Rendered floor plan of ${title}`);
    plan.value[target] = saved.url;
    toast.success(target === 'drawing' ? 'Drawing saved' : 'Coloured plan saved');
    analyse();
  } catch (e) { error.value = errorText(e); }
  busy.value = '';
}
const slugText = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'plan';

// ── 3. Walls ──
const maskUrl = ref('');
let prepared = null;
let images = null;
let timer = 0;
async function analyse() {
  if (!plan.value.render && !plan.value.drawing) return;
  try {
    const load = async (src) => (src ? loadImage(big(src)).catch(() => loadImage(src)) : null);
    const [render, drawing] = await Promise.all([load(plan.value.render), load(plan.value.drawing)]);
    images = { render: render || drawing, drawing: drawing || render };
    remask();
  } catch (e) { error.value = errorText(e); }
}
function remask() {
  if (!images) return;
  prepared = prepare({ ...images, threshold: Number(plan.value.threshold), wall: Number(plan.value.wall) });
  maskUrl.value = maskPreview(prepared).toDataURL('image/png');
}
watch(() => [plan.value.threshold, plan.value.wall], () => { clearTimeout(timer); timer = setTimeout(remask, 250); });
onMounted(analyse);

// ── 4. Rooms ──
const placing = ref(-1);
function placeRoom(e) {
  const [x, y] = pct(e, e.currentTarget).map((v) => Math.round(v * 10) / 10);
  if (placing.value >= 0 && plan.value.rooms[placing.value]) {
    Object.assign(plan.value.rooms[placing.value], { x, y });
    placing.value = -1;
  } else if (plan.value.rooms.length < 30) {
    plan.value.rooms.push({ label: `Room ${plan.value.rooms.length + 1}`, note: '', x, y });
  }
}

// ── 5. Preview, still picture and video ──
const previewKey = ref(0);
const progress = ref(0);
const job = ref(null); // the uploaded video while the server converts it

async function sceneParts() {
  if (!prepared) await analyse();
  if (!prepared) throw new Error('Add the drawing or the coloured plan first');
  const photos = (await Promise.all((props.project.gallery || []).filter((src) => src !== plan.value.render && src !== plan.value.drawing).slice(0, 6)
    .map((src) => loadImage(src).catch(() => null)))).filter(Boolean);
  const logo = await loadImage('/brand/logo.png').catch(() => null);
  const where = [props.project.location || props.project.county, props.project.client_public].filter(Boolean).join(' · ');
  return {
    prepared, height3d: Number(plan.value.height), rooms: plan.value.rooms, facts: plan.value.facts, colours: sceneColours(),
    captions: { eyebrow: 'Project plan', title: props.project.title || '', subtitle: where }, photos, logo, site: location.host,
  };
}

async function makeStill() {
  busy.value = 'Making the 3D picture…';
  error.value = '';
  try {
    const parts = await sceneParts();
    const c = document.createElement('canvas');
    c.width = 2400; c.height = 1350;
    drawFrame(c.getContext('2d'), { ...parts, captions: null, t: TIMELINE.live, width: 2400, height: 1350, ratio: 1 });
    const saved = await uploadCanvas(c, `${slugText(props.project.title || 'plan')}-3d.png`, `3D view of the floor plan of ${props.project.title || 'the project'}`);
    plan.value.view3d = saved.url;
    toast.success('3D picture saved');
  } catch (e) { error.value = errorText(e); }
  busy.value = '';
}

async function makeVideo() {
  if (typeof MediaRecorder === 'undefined') { error.value = 'This browser cannot record video. Use Chrome, Edge or Firefox on a computer.'; return; }
  error.value = '';
  busy.value = 'Recording the animation… keep this tab open and visible.';
  progress.value = 0;
  try {
    const parts = await sceneParts();
    const W = 1280; const H = 720;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const photosAt = TIMELINE.live + 1;
    const total = photosAt + (parts.photos.length || parts.logo ? photoSeconds(parts.photos.length) : 0);
    const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 6_000_000 });
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const finished = new Promise((resolve) => { recorder.onstop = resolve; });
    drawFrame(ctx, { ...parts, t: 0, width: W, height: H, ratio: 1, photosAt });
    recorder.start(1000);
    const start = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        const t = (performance.now() - start) / 1000;
        drawFrame(ctx, { ...parts, t: Math.min(t, total), width: W, height: H, ratio: 1, photosAt });
        progress.value = Math.min(100, Math.round((t / total) * 100));
        if (t >= total) resolve(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    recorder.stop();
    await finished;
    busy.value = 'Uploading the video…';
    const body = new FormData();
    body.append('alt', `${props.project.title || 'Project'}: floor plan animation`);
    body.append('file', new File(chunks, `${slugText(props.project.title || 'plan')}-animation.webm`, { type: 'video/webm' }));
    job.value = await adminFetch('/api/admin/files', { method: 'POST', body, silent: true });
    busy.value = '';
    waitForVideo();
  } catch (e) { error.value = errorText(e); busy.value = ''; }
}

// The server converts the recording (WebM for most browsers, MP4 for older iPhones, and a poster picture).
async function waitForVideo() {
  while (job.value && job.value.status === 'processing') {
    await new Promise((r) => setTimeout(r, 3000));
    try { job.value = await adminFetch(`/api/admin/files/${job.value.id}`); } catch { return; }
  }
  if (job.value?.status === 'ready') {
    Object.assign(plan.value, { video: job.value.url, videoMp4: job.value.fallback || '', poster: job.value.poster || '' });
    toast.success('Animation ready. Select Save to publish it.');
  } else if (job.value) error.value = `The video could not be converted: ${job.value.error || 'unknown error'}`;
}
onBeforeUnmount(() => { job.value = null; clearTimeout(timer); });
</script>

<template>
  <div class="space-y-6">
    <p class="text-sm text-ink-soft">Turns the floor plan into a 3D view and an animation for the project page. Work through the steps, then select Save.</p>
    <p v-if="error" role="alert" class="error-text">{{ error }}</p>
    <p v-if="busy" role="status" class="rounded-lg bg-mist px-3 py-2 text-sm">{{ busy }}<template v-if="progress && busy.startsWith('Recording')"> {{ progress }}%</template></p>

    <!-- 1 -->
    <section class="space-y-2">
      <h3 class="font-semibold">1. Plan file (read on the page)</h3>
      <FileField v-model="plan.file" label="Plan (PDF or picture). Visitors read it on the project page." accept=".pdf,image/*" kind="pdf" />
    </section>

    <!-- 2 -->
    <section class="space-y-3">
      <h3 class="font-semibold">2. Drawing and coloured plan</h3>
      <p class="text-xs text-ink-soft">Open the plan, drag a box around the line drawing and save it, then the coloured (rendered) plan. Both must show the same floor at the same angle. If you have only one, save it as both.</p>
      <div class="flex flex-wrap items-center gap-2">
        <label class="btn-line cursor-pointer"><Icon name="file" class="size-4" />Open a PDF or picture<input type="file" accept=".pdf,image/*" class="sr-only" @change="pickFile"></label>
        <button v-if="plan.file?.endsWith('.pdf')" type="button" class="btn-line" @click="openSource(plan.file)">Open the plan file above</button>
        <template v-if="pdf && pdf.numPages > 1">
          <label class="text-sm">Page <select v-model.number="pageNo" class="input inline-block w-20" @change="showPage"><option v-for="n in pdf.numPages" :key="n" :value="n">{{ n }}</option></select></label>
        </template>
      </div>
      <div v-if="sourceUrl" class="space-y-2">
        <div class="relative cursor-crosshair touch-none select-none overflow-hidden rounded-lg border border-[var(--adm-line)] bg-white" @pointerdown="selStart" @pointermove="selMove" @pointerup="selEnd">
          <img :src="sourceUrl" alt="The plan page" class="pointer-events-none block w-full" draggable="false">
          <div v-if="box" class="pointer-events-none absolute border-2 border-sky-500 bg-sky-400/15" :style="{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }"></div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn-brand" :disabled="!!busy" @click="saveCut('drawing')">Save {{ box?.w > 2 ? 'selection' : 'whole page' }} as the drawing</button>
          <button type="button" class="btn-brand" :disabled="!!busy" @click="saveCut('render')">Save {{ box?.w > 2 ? 'selection' : 'whole page' }} as the coloured plan</button>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <ImagePicker v-model="plan.drawing" label="Drawing (black lines)" @update:model-value="analyse" />
        <ImagePicker v-model="plan.render" label="Coloured plan" @update:model-value="analyse" />
      </div>
    </section>

    <!-- 3 -->
    <section v-if="plan.render || plan.drawing" class="space-y-3">
      <h3 class="font-semibold">3. Walls</h3>
      <p class="text-xs text-ink-soft">Blue shows what will be raised as walls. Raise "Darkness" if walls are missing; raise "Thinnest wall" if text and furniture lines turn blue.</p>
      <div class="grid gap-4 sm:grid-cols-3">
        <label class="text-sm">Darkness of wall lines: {{ plan.threshold }}<input v-model.number="plan.threshold" type="range" min="20" max="250" class="w-full"></label>
        <label class="text-sm">Thinnest wall: {{ plan.wall }} px<input v-model.number="plan.wall" type="range" min="1" max="40" class="w-full"></label>
        <label class="text-sm">Wall height: {{ plan.height }}<input v-model.number="plan.height" type="range" min="4" max="120" class="w-full"></label>
      </div>
      <img v-if="maskUrl" :src="maskUrl" alt="Walls found in the drawing, shown in blue" class="w-full rounded-lg border border-[var(--adm-line)] bg-white">
    </section>

    <!-- 4 -->
    <section v-if="plan.render || plan.drawing" class="space-y-3">
      <h3 class="font-semibold">4. Room labels</h3>
      <p class="text-xs text-ink-soft">Click the plan to add a label. To move one, select "Place" then click its new spot.</p>
      <div class="relative cursor-crosshair overflow-hidden rounded-lg border border-[var(--adm-line)] bg-white" @click="placeRoom">
        <img :src="plan.render || plan.drawing" alt="Plan for placing room labels" class="pointer-events-none block w-full" draggable="false">
        <span v-for="(r, i) in plan.rooms" :key="i" class="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white"
          :class="placing === i && 'ring-2 ring-sky-400'" :style="{ left: `${r.x}%`, top: `${r.y}%` }">{{ r.label }}</span>
        <span v-for="(r, i) in plan.rooms" :key="`d${i}`" class="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-500 ring-2 ring-white" :style="{ left: `${r.x}%`, top: `${r.y}%` }"></span>
      </div>
      <ul class="space-y-2">
        <li v-for="(r, i) in plan.rooms" :key="i" class="flex flex-wrap items-center gap-2 rounded-xl bg-mist p-2">
          <input v-model="r.label" class="input w-44" maxlength="40" aria-label="Room name">
          <input v-model="r.note" class="input w-44" maxlength="40" placeholder="Note, e.g. 10 seats" aria-label="Note">
          <span class="text-xs text-ink-soft">{{ r.x }}%, {{ r.y }}%</span>
          <button type="button" class="link text-xs" @click="placing = placing === i ? -1 : i">{{ placing === i ? 'Click the plan…' : 'Place' }}</button>
          <button type="button" class="link text-xs" @click="plan.rooms.splice(i, 1)">Remove</button>
        </li>
      </ul>
      <fieldset class="space-y-2">
        <legend class="label">Key figures (shown beside the plan and in the video)</legend>
        <div v-for="(f, i) in plan.facts" :key="i" class="flex flex-wrap gap-2">
          <input v-model="f.label" class="input w-40" maxlength="40" placeholder="e.g. Width" aria-label="Figure name">
          <input v-model="f.value" class="input w-40" maxlength="60" placeholder="e.g. 17.5 m" aria-label="Figure value">
          <button type="button" class="link text-xs" @click="plan.facts.splice(i, 1)">Remove</button>
        </div>
        <button v-if="plan.facts.length < 12" type="button" class="btn-line" @click="plan.facts.push({ label: '', value: '' })"><Icon name="plus" class="size-4" />Add a figure</button>
      </fieldset>
    </section>

    <!-- 5 -->
    <section v-if="plan.render || plan.drawing" class="space-y-3">
      <h3 class="font-semibold">5. 3D view and animation</h3>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn-line" @click="previewKey++"><Icon name="refresh" class="size-4" />Refresh the preview</button>
        <button type="button" class="btn-line" :disabled="!!busy" @click="makeStill"><Icon name="image" class="size-4" />Save a 3D picture</button>
        <button type="button" class="btn-brand" :disabled="!!busy || job?.status === 'processing'" @click="makeVideo"><Icon name="spark" class="size-4" />Create the animation video</button>
      </div>
      <p v-if="job?.status === 'processing'" role="status" class="text-sm">Converting the video on the server (WebM and MP4)… this takes a minute or two.</p>
      <div class="rounded-lg bg-[#2d2e2f] p-3">
        <FloorPlanViewer :key="previewKey" :plan="{ ...plan, video: '', view3d: '' }" :title="project.title || ''" />
      </div>
      <div v-if="plan.video" class="space-y-1">
        <p class="label">Animation on the project page</p>
        <video :src="plan.video" :poster="plan.poster || undefined" controls playsinline class="w-full rounded-lg bg-black"></video>
        <button type="button" class="link text-xs" @click="Object.assign(plan, { video: '', videoMp4: '', poster: '' })">Remove the video from the page</button>
      </div>
      <p v-if="plan.view3d" class="text-xs">3D picture: <a :href="plan.view3d" target="_blank" rel="noopener" class="link">open</a> · <button type="button" class="link" @click="plan.view3d = ''">remove</button></p>
    </section>
  </div>
</template>
