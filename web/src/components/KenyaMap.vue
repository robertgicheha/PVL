<script setup>
// Dotted map of Kenya built from a rough outline, with a pin for each county that has portfolio projects.
// When projects are passed in, pointing at a pin previews a project and selecting it opens the details.
const props = defineProps({ places: { type: Array, default: () => [] }, projects: { type: Array, default: () => [] } });

const OUTLINE = [[33.93, -0.99], [34.48, -1.12], [35.0, -1.55], [36.0, -2.4], [36.79, -2.55], [37.68, -3.45], [38.4, -3.95], [39.2, -4.68], [39.5, -4.25], [39.8, -3.5], [40.15, -3.0], [40.6, -2.4], [41.0, -1.95], [41.55, -1.68], [41.0, -0.85], [40.99, 2.8], [41.9, 3.98], [41.2, 3.96], [40.76, 4.27], [39.85, 3.86], [39.55, 3.42], [38.9, 3.5], [38.1, 3.62], [37.1, 4.25], [36.05, 4.45], [35.93, 4.62], [35.0, 4.45], [34.4, 4.3], [33.98, 4.23], [34.4, 3.4], [34.6, 2.9], [34.45, 2.4], [34.55, 1.2], [34.1, 0.95], [34.05, 0.5], [33.93, 0.1]];
const COUNTIES = {
  // Neighbouring pins around Nairobi are spread a little so that each one can be pointed at.
  Nairobi: [36.82, -1.32], Kajiado: [36.66, -1.95], Kiambu: [36.76, -0.9], Machakos: [37.45, -1.52], Nakuru: [36.07, -0.3],
  'Trans Nzoia': [34.95, 1.02], Nyamira: [34.93, -0.57], Nyeri: [36.95, -0.42], Mombasa: [39.67, -4.05], Kisumu: [34.76, -0.1],
  'Uasin Gishu': [35.27, 0.52], Meru: [37.65, 0.05], Kilifi: [39.85, -3.63],
};
const SCALE = 46; // pixels per degree
const MIN_LON = 33.6;
const MAX_LAT = 5.0;
const x = (lon) => (lon - MIN_LON) * SCALE;
const y = (lat) => (MAX_LAT - lat) * SCALE;
const width = Math.ceil(x(42.1));
const height = Math.ceil(y(-4.9));

function inside(lon, lat) {
  let c = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i];
    const [xj, yj] = OUTLINE[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

const dots = [];
for (let py = 4; py < height; py += 9) {
  for (let px = 4; px < width; px += 9) {
    if (inside(px / SCALE + MIN_LON, MAX_LAT - py / SCALE)) dots.push([px, py]);
  }
}
// One path for all dots keeps the page light: about 1,100 separate circles would slow hydration.
const dotsPath = dots.map(([cx, cy]) => `M${cx} ${cy}h.1`).join("");
const pins = computed(() => props.places.filter((p) => COUNTIES[p.name]).map((p) => ({ ...p, cx: x(COUNTIES[p.name][0]), cy: y(COUNTIES[p.name][1]) })));

const inCounty = (name) => props.projects.filter((p) => p.county === name);
const interactive = computed(() => props.projects.length > 0);

// ── Preview on hover or keyboard focus ──
const hover = ref(null);
let leaving;
function show(pin) { clearTimeout(leaving); if (interactive.value && inCounty(pin.name).length) hover.value = pin; }
function hide() { clearTimeout(leaving); leaving = setTimeout(() => { hover.value = null; }, 180); }
const keep = () => clearTimeout(leaving);
// The card opens towards the middle of the map, so that it stays on the screen.
const cardStyle = computed(() => {
  const pin = hover.value;
  const left = pin.cx / width;
  const top = pin.cy / height;
  return { left: `${left * 100}%`, top: `${top * 100}%`, transform: `translate(${left > 0.55 ? '-85%' : '-15%'}, ${top > 0.55 ? 'calc(-100% - 14px)' : '14px'})` };
});

// ── Details window ──
const dialog = ref(null);
const county = ref('');
const index = ref(0);
const detail = ref(null);
const list = computed(() => inCounty(county.value));
const project = computed(() => list.value[index.value]);
const stage = { proposed: 'Proposed design', ongoing: 'Ongoing', completed: 'Completed' };
async function open(name, at = 0) {
  if (!inCounty(name).length) return;
  county.value = name;
  index.value = at;
  hover.value = null;
  await nextTick();
  if (!dialog.value.open) dialog.value.showModal();
}
// The longer facts (scope, duration, client type) are fetched when a project is opened.
watch(project, async (current) => {
  detail.value = null;
  if (!current) return;
  const full = await $fetch(`/api/public/projects/${current.slug}`).catch(() => null);
  if (project.value?.slug === current.slug) detail.value = full;
});
const facts = computed(() => [
  ['County', project.value?.county], ['Category', project.value?.category], ['Stage', stage[project.value?.project_status]],
  ['Client type', detail.value?.client_type], ['Duration', detail.value?.duration],
].filter(([, v]) => v));
const close = () => dialog.value?.close();
onBeforeUnmount(() => clearTimeout(leaving));
</script>

<template>
  <div class="relative">
    <svg :viewBox="`0 0 ${width} ${height}`" :role="interactive ? 'group' : 'img'" :aria-label="`Map of Kenya showing ${pins.length} counties with Pawil Ventures projects`" class="h-auto w-full overflow-visible">
      <path :d="dotsPath" fill="none" stroke="#c1cedb" stroke-width="3.8" stroke-linecap="round" />
      <g v-for="p in pins" :key="p.name" class="pin" :class="{ 'is-live': interactive, 'is-on': hover?.name === p.name }"
        :tabindex="interactive ? 0 : undefined" :role="interactive ? 'button' : undefined" :aria-label="`${p.name}: ${p.total} ${p.total === 1 ? 'project' : 'projects'}`"
        @pointerenter="show(p)" @pointerleave="hide" @focus="show(p)" @blur="hide" @click="open(p.name)" @keydown.enter.prevent="open(p.name)" @keydown.space.prevent="open(p.name)">
        <circle :cx="p.cx" :cy="p.cy" r="13" fill="#199de9" opacity=".18" class="halo" />
        <circle :cx="p.cx" :cy="p.cy" r="5.5" fill="#199de9" stroke="#fff" stroke-width="2" />
        <circle :cx="p.cx" :cy="p.cy" r="10" fill="transparent" />
        <title v-if="!interactive">{{ p.name }}: {{ p.total }}</title>
      </g>
    </svg>

    <!-- Preview card -->
    <div v-if="hover" class="absolute z-20 w-60 rounded-md border border-border bg-card p-2 text-left shadow-xl" :style="cardStyle" @pointerenter="keep" @pointerleave="hide">
      <button type="button" class="block w-full text-left" @click="open(hover.name)" @focus="keep" @blur="hide">
        <img v-if="inCounty(hover.name)[0].image" :src="inCounty(hover.name)[0].image" alt="" class="aspect-[16/9] w-full rounded object-cover">
        <span class="mt-2 block text-xs font-bold leading-snug text-foreground line-clamp-2">{{ inCounty(hover.name)[0].title }}</span>
        <span class="mt-1 block text-[11px] text-muted-foreground">{{ hover.name }} · {{ inCounty(hover.name).length > 1 ? `${inCounty(hover.name).length} projects` : inCounty(hover.name)[0].category }}</span>
        <span class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-primary">View details <Icon name="arrow" class="size-3.5" /></span>
      </button>
    </div>

    <!-- Details window -->
    <dialog v-if="interactive" ref="dialog" class="m-auto max-h-[90vh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-border bg-card p-0 text-left text-foreground shadow-2xl backdrop:bg-black/60" aria-labelledby="map-project-title" @click.self="close">
      <article v-if="project">
        <div class="relative">
          <img v-if="project.image" :src="project.image" :alt="project.image_alt || project.title" class="aspect-[16/9] w-full object-cover">
          <button type="button" class="absolute top-2 right-2 grid size-10 place-items-center rounded-full bg-white text-[#0a2c47] shadow" aria-label="Close" @click="close"><Icon name="close" class="size-5" /></button>
        </div>
        <div class="p-5 sm:p-6">
          <h3 id="map-project-title" class="text-lg font-bold leading-snug text-foreground">{{ project.title }}</h3>
          <p v-if="project.excerpt" class="mt-2 text-sm leading-relaxed text-muted-foreground">{{ project.excerpt }}</p>
          <dl class="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
            <div v-for="[label, value] in facts" :key="label"><dt class="text-[11px] text-muted-foreground">{{ label }}</dt><dd class="font-semibold">{{ value }}</dd></div>
          </dl>
          <div v-if="detail?.scope" class="mt-4 text-sm"><p class="text-[11px] text-muted-foreground">Scope</p><p class="mt-1 whitespace-pre-line leading-relaxed">{{ detail.scope }}</p></div>
          <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
            <RouterLink :to="`/projects/${project.slug}`" class="btn-brand">View full project <Icon name="arrow" class="size-4" /></RouterLink>
            <div v-if="list.length > 1" class="flex items-center gap-2 text-xs">
              <button type="button" class="btn-line !min-h-9 !px-3 !py-1" aria-label="Previous project" @click="index = (index + list.length - 1) % list.length">‹</button>
              <span>{{ index + 1 }} of {{ list.length }} in {{ county }}</span>
              <button type="button" class="btn-line !min-h-9 !px-3 !py-1" aria-label="Next project" @click="index = (index + 1) % list.length">›</button>
            </div>
          </div>
        </div>
      </article>
    </dialog>
  </div>
</template>

<style scoped>
.pin.is-live { cursor: pointer; outline: none; }
.pin .halo { transition: r .2s ease, opacity .2s ease; }
.pin.is-on .halo, .pin.is-live:hover .halo, .pin.is-live:focus-visible .halo { r: 18; opacity: .35; }
</style>
