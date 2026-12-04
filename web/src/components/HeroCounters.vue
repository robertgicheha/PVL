<script setup>
// Four counters on the hero image. They come from Dashboard > Cards and blocks, group "hero_stats".
// A figure can be typed (120+) or use {projects} / {counties} for the live number from the database.
// Counters with no figure are not shown, so nothing is ever invented.
const props = defineProps({ items: { type: Array, default: () => [] }, counts: { type: Object, default: () => ({}) } });

const live = (value) => String(value ?? '').replace(/\{(\w+)\}/g, (_, key) => props.counts[key] ?? '');
const parts = (value) => {
  const m = live(value).match(/^(\D*)([\d,.]+)(.*)$/);
  return m ? { prefix: m[1], number: Number(m[2].replace(/,/g, '')), suffix: m[3] } : null;
};
const shown = computed(() => props.items.filter((i) => live(i.value).trim()).slice(0, 4).map((i) => ({ ...i, final: live(i.value), p: parts(i.value) })));

const shownNumbers = ref({});
const root = ref(null);
const format = (n) => Math.round(n).toLocaleString('en-KE');
function run() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  shown.value.forEach((item) => {
    if (!item.p || reduced) { shownNumbers.value[item.title] = item.p ? format(item.p.number) : ''; return; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 1600);
      shownNumbers.value[item.title] = format(item.p.number * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
onMounted(() => {
  // With no counters to show there is nothing to watch or animate.
  if (!root.value) return;
  if (!('IntersectionObserver' in window)) return run();
  const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { observer.disconnect(); run(); } }, { threshold: 0.4 });
  observer.observe(root.value);
  onBeforeUnmount(() => observer.disconnect());
});
</script>

<template>
  <ul v-if="shown.length" ref="root" class="hero-counters mt-10 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-lg text-white lg:grid-cols-4" aria-label="Pawil Ventures in numbers">
    <li v-for="i in shown" :key="i.title" class="flex items-center gap-3 px-4 py-4 sm:px-5">
      <Icon :name="i.icon || 'building'" class="hidden size-9 shrink-0 text-brand-300 sm:block" />
      <p>
        <span class="block text-2xl leading-none font-bold sm:text-[1.7rem]" :aria-label="i.final">
          <span aria-hidden="true">{{ i.p ? `${i.p.prefix}${shownNumbers[i.title] ?? '0'}${i.p.suffix}` : i.final }}</span>
        </span>
        <span class="mt-1 block text-xs leading-snug text-slate-200">{{ i.title }}</span>
      </p>
    </li>
  </ul>
</template>
