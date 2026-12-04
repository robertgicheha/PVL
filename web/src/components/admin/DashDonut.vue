<script setup>
// Shares of a total. Every slice is also listed with its percentage, so colour is never the only clue.
const props = defineProps({ items: { type: Array, required: true }, unit: { type: String, default: 'Total' } });
const total = computed(() => props.items.reduce((a, i) => a + Number(i.total), 0));
const R = 54;
const round = 2 * Math.PI * R;
const active = ref(-1);
const slices = computed(() => {
  let offset = 0;
  const gap = props.items.length > 1 ? 2 : 0;
  return props.items.map((item, i) => {
    const share = total.value ? Number(item.total) / total.value : 0;
    const slice = { ...item, color: `var(--series-${(i % 5) + 1})`, percent: Math.round(share * 1000) / 10, dash: `${Math.max(0, share * round - gap)} ${round}`, offset: -offset };
    offset += share * round;
    return slice;
  });
});
</script>

<template>
  <p v-if="!total" class="py-12 text-center text-sm text-ink-soft">No enquiries in this period.</p>
  <div v-else class="flex flex-wrap items-center justify-center gap-5">
    <div class="relative size-40 shrink-0">
      <svg viewBox="0 0 140 140" class="size-full -rotate-90" aria-hidden="true">
        <circle v-for="(s, i) in slices" :key="s.label" cx="70" cy="70" :r="R" fill="none" :stroke="s.color" :stroke-width="active === i ? 26 : 22" :stroke-dasharray="s.dash" :stroke-dashoffset="s.offset" @pointerenter="active = i" @pointerleave="active = -1"><title>{{ s.label }}: {{ s.total }} ({{ s.percent }}%)</title></circle>
      </svg>
      <div class="pointer-events-none absolute inset-0 grid place-content-center text-center">
        <p class="text-2xl font-bold leading-none">{{ active >= 0 ? slices[active].total : total }}</p>
        <p class="mt-1 max-w-20 truncate text-xs text-ink-soft capitalize">{{ active >= 0 ? slices[active].label : unit }}</p>
      </div>
    </div>
    <ul class="min-w-36 grow space-y-2 text-xs">
      <li v-for="(s, i) in slices" :key="s.label" class="flex items-center gap-2" @pointerenter="active = i" @pointerleave="active = -1">
        <span class="size-2.5 shrink-0 rounded-full" :style="{ background: s.color }" />
        <span class="min-w-0 grow truncate capitalize" :title="s.label">{{ s.label }}</span>
        <span class="font-semibold tabular-nums">{{ s.percent }}%</span>
      </li>
    </ul>
  </div>
</template>
