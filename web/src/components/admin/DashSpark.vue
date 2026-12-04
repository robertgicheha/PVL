<script setup>
// A small trend line for a figure card. The card's number and change carry the meaning; this shows the shape.
const props = defineProps({ values: { type: Array, default: () => [] }, color: { type: String, required: true } });
const points = computed(() => {
  // At most 14 points, so a long period still reads as a line.
  const size = Math.max(1, Math.ceil(props.values.length / 14));
  const list = [];
  for (let i = 0; i < props.values.length; i += size) list.push(props.values.slice(i, i + size).reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...list);
  return list.map((v, i) => `${(i / Math.max(1, list.length - 1)) * 96 + 2},${30 - (v / max) * 26}`).join(' ');
});
</script>

<template>
  <svg viewBox="0 0 100 34" preserveAspectRatio="none" class="h-10 w-20 shrink-0" aria-hidden="true">
    <polyline :points="points" fill="none" :stroke="color" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
  </svg>
</template>
