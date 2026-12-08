<script setup>
// Columns, one per month. Hover or use the arrow keys to read a value.
const props = defineProps({
  items: { type: Array, default: () => [] }, // [{ label, value }]
  name: { type: String, required: true },
});
const box = ref(null);
const width = ref(520);
const HEIGHT = 220;
const pad = { left: 38, right: 8, top: 12, bottom: 26 };
const active = ref(-1);
const top = computed(() => {
  const max = Math.max(4, ...props.items.map((p) => Number(p.value)));
  const step = 10 ** Math.floor(Math.log10(max / 4));
  const nice = [1, 2, 5, 10].map((m) => m * step).find((s) => s * 4 >= max);
  return Math.max(4, Math.ceil(nice) * 4);
});
const slot = computed(() => (width.value - pad.left - pad.right) / Math.max(1, props.items.length));
const barW = computed(() => Math.max(4, Math.min(36, slot.value - 4)));
const x = (i) => pad.left + i * slot.value + (slot.value - barW.value) / 2;
const y = (v) => pad.top + (1 - v / top.value) * (HEIGHT - pad.top - pad.bottom);
const ticks = computed(() => [0, 1, 2, 3, 4].map((i) => (top.value / 4) * i));
const short = (label) => { const d = new Date(`${label}-01T00:00:00`); return Number.isNaN(d.getTime()) ? label : d.toLocaleString('en-KE', { month: 'short' }); };
const long = (label) => { const d = new Date(`${label}-01T00:00:00`); return Number.isNaN(d.getTime()) ? label : d.toLocaleString('en-KE', { month: 'long', year: 'numeric' }); };
const every = computed(() => Math.max(1, Math.ceil(props.items.length / Math.max(2, Math.floor(width.value / 48)))));
function step(by) { active.value = Math.max(0, Math.min(props.items.length - 1, (active.value < 0 ? props.items.length - 1 : active.value) + by)); }
let observer;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => { width.value = Math.max(240, entry.contentRect.width); });
  observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="box" class="relative" tabindex="0" role="img" :aria-label="`${name} per month. Use the arrow keys to read each month.`" @pointerleave="active = -1" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)" @blur="active = -1">
    <svg :width="width" :height="HEIGHT" class="block max-w-full">
      <g v-for="t in ticks" :key="t">
        <line :x1="pad.left" :x2="width - pad.right" :y1="y(t)" :y2="y(t)" stroke="var(--adm-line)" />
        <text :x="pad.left - 8" :y="y(t) + 4" text-anchor="end" font-size="11" fill="var(--color-ink-soft)">{{ t.toLocaleString('en-KE') }}</text>
      </g>
      <g v-for="(p, i) in items" :key="p.label">
        <!-- the hit area is the whole column slot, taller than the bar -->
        <rect :x="pad.left + i * slot" :y="pad.top" :width="slot" :height="HEIGHT - pad.top - pad.bottom" fill="transparent" @pointerenter="active = i" />
        <path v-if="Number(p.value) > 0" class="pointer-events-none" :fill="active === -1 || active === i ? 'var(--series-1)' : 'color-mix(in srgb, var(--series-1) 45%, transparent)'"
          :d="`M${x(i)},${y(0)} V${y(p.value) + Math.min(4, y(0) - y(p.value))} q0,-${Math.min(4, y(0) - y(p.value))} ${Math.min(4, barW / 2)},-${Math.min(4, y(0) - y(p.value))} H${x(i) + barW - Math.min(4, barW / 2)} q${Math.min(4, barW / 2)},0 ${Math.min(4, barW / 2)},${Math.min(4, y(0) - y(p.value))} V${y(0)} Z`" />
        <text v-if="i % every === 0" :x="x(i) + barW / 2" :y="HEIGHT - 8" text-anchor="middle" font-size="11" fill="var(--color-ink-soft)">{{ short(p.label) }}</text>
      </g>
      <line :x1="pad.left" :x2="width - pad.right" :y1="y(0)" :y2="y(0)" stroke="var(--color-ink-soft)" stroke-opacity=".5" />
    </svg>
    <div v-if="active >= 0 && items[active]" class="pointer-events-none absolute top-0 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-surface)] px-3 py-2 text-xs shadow-lg" :style="{ left: `${Math.min(Math.max(x(active) - 50, 0), width - 140)}px` }" role="status">
      <p class="text-ink-soft">{{ long(items[active].label) }}</p>
      <p class="text-sm font-bold">{{ Number(items[active].value).toLocaleString('en-KE') }} {{ name.toLowerCase() }}</p>
    </div>
  </div>
</template>
