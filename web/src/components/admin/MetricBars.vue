<script setup>
// A ranked list with a bar per row: top pages, browsers, sources. One colour (it is one measure), value at the end.
const props = defineProps({
  items: { type: Array, default: () => [] }, // [{ label, value }]
  unit: { type: String, default: '' },
  limit: { type: Number, default: 8 },
  format: { type: Function, default: (v) => Number(v).toLocaleString('en-KE') },
});
const rows = computed(() => props.items.filter((i) => i.label != null && Number(i.value) > 0).slice(0, props.limit));
const max = computed(() => Math.max(1, ...rows.value.map((r) => Number(r.value))));
const total = computed(() => props.items.reduce((n, r) => n + (Number(r.value) || 0), 0));
</script>

<template>
  <ol v-if="rows.length" class="space-y-2.5">
    <li v-for="r in rows" :key="r.label" class="text-sm" :title="`${r.label}: ${format(r.value)}${unit ? ` ${unit}` : ''} (${Math.round((r.value / total) * 100)}%)`">
      <div class="flex items-baseline justify-between gap-3">
        <span class="min-w-0 truncate">{{ r.label || '(not set)' }}</span>
        <span class="shrink-0 font-semibold tabular-nums">{{ format(r.value) }}</span>
      </div>
      <div class="mt-1 h-1.5 rounded-full bg-[var(--adm-line)]"><div class="h-full rounded-full bg-[var(--series-1)]" :style="{ width: `${Math.max(2, (r.value / max) * 100)}%` }"></div></div>
    </li>
  </ol>
  <p v-else class="text-sm text-ink-soft">No data for this period yet.</p>
</template>
