<script setup>
// One series over time, with a tooltip that follows the pointer or the arrow keys.
const props = defineProps({
  points: { type: Array, required: true }, // [{ label, value }]
  name: { type: String, required: true },
});
const box = ref(null);
const width = ref(520);
const HEIGHT = 230;
const pad = { left: 34, right: 10, top: 14, bottom: 26 };
const active = ref(-1);

const top = computed(() => {
  const max = Math.max(4, ...props.points.map((p) => p.value));
  const step = 10 ** Math.floor(Math.log10(max / 4));
  const nice = [1, 2, 5, 10].map((m) => m * step).find((s) => s * 4 >= max);
  return Math.max(4, Math.ceil(nice) * 4);
});
const x = (i) => pad.left + (i / Math.max(1, props.points.length - 1)) * (width.value - pad.left - pad.right);
const y = (v) => pad.top + (1 - v / top.value) * (HEIGHT - pad.top - pad.bottom);
const line = computed(() => props.points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(''));
const area = computed(() => (props.points.length ? `${line.value}L${x(props.points.length - 1)},${y(0)}L${x(0)},${y(0)}Z` : ''));
const ticks = computed(() => [0, 1, 2, 3, 4].map((i) => (top.value / 4) * i));
const labelled = computed(() => {
  const every = Math.max(1, Math.ceil(props.points.length / Math.max(2, Math.floor(width.value / 90))));
  return props.points.map((p, i) => ({ ...p, i })).filter((p) => p.i % every === 0);
});

function point(event) {
  const left = event.clientX - box.value.getBoundingClientRect().left;
  const span = width.value - pad.left - pad.right;
  active.value = Math.max(0, Math.min(props.points.length - 1, Math.round(((left - pad.left) / span) * (props.points.length - 1))));
}
function step(by) { active.value = Math.max(0, Math.min(props.points.length - 1, (active.value < 0 ? props.points.length - 1 : active.value) + by)); }
let observer;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => { width.value = Math.max(240, entry.contentRect.width); });
  observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="box" class="relative" tabindex="0" role="img" :aria-label="`${name} over time. Use the left and right arrow keys to read each point.`" @pointermove="point" @pointerleave="active = -1" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)" @blur="active = -1">
    <svg :width="width" :height="HEIGHT" class="block max-w-full">
      <defs><linearGradient id="dash-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--series-1)" stop-opacity=".28" /><stop offset="1" stop-color="var(--series-1)" stop-opacity="0" /></linearGradient></defs>
      <g v-for="t in ticks" :key="t">
        <line :x1="pad.left" :x2="width - pad.right" :y1="y(t)" :y2="y(t)" stroke="var(--adm-line)" />
        <text :x="pad.left - 8" :y="y(t) + 4" text-anchor="end" font-size="11" fill="var(--color-ink-soft)">{{ t }}</text>
      </g>
      <text v-for="p in labelled" :key="p.i" :x="x(p.i)" :y="HEIGHT - 6" :text-anchor="p.i === 0 ? 'start' : 'middle'" font-size="11" fill="var(--color-ink-soft)">{{ p.label }}</text>
      <path :d="area" fill="url(#dash-area)" />
      <path :d="line" fill="none" stroke="var(--series-1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      <template v-if="points.length <= 31">
        <circle v-for="(p, i) in points" :key="i" :cx="x(i)" :cy="y(p.value)" r="3" fill="var(--adm-surface)" stroke="var(--series-1)" stroke-width="2" />
      </template>
      <template v-if="active >= 0">
        <line :x1="x(active)" :x2="x(active)" :y1="pad.top" :y2="y(0)" stroke="var(--color-ink-soft)" stroke-dasharray="3 3" />
        <circle :cx="x(active)" :cy="y(points[active].value)" r="5" fill="var(--series-1)" stroke="var(--adm-surface)" stroke-width="2" />
      </template>
    </svg>
    <div v-if="active >= 0" class="pointer-events-none absolute top-0 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-surface)] px-3 py-2 text-xs shadow-lg" :style="{ left: `${Math.min(Math.max(x(active) - 55, 0), width - 130)}px` }" role="status">
      <p class="text-ink-soft">{{ points[active].label }}</p>
      <p class="text-sm font-bold">{{ points[active].value }} {{ name.toLowerCase() }}</p>
    </div>
  </div>
</template>
