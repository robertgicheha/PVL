<script setup>
// Previous clients, scrolling sideways without end. Logos are managed in Dashboard > Clients (logo carousel).
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const clients = computed(() => props.home.clients || []);
// Enough copies to fill a wide screen, then the whole set is repeated once more for the seamless loop.
const row = computed(() => (clients.value.length ? Array.from({ length: Math.max(1, Math.ceil(8 / clients.value.length)) }, () => clients.value).flat() : []));
const time = computed(() => `${Math.max(20, row.value.length * 4)}s`);
</script>

<template>
  <section v-if="clients.length" class="bg-white" aria-labelledby="clients-title">
    <div class="wrap pt-12 pb-3 text-center">
      <p class="eyebrow">{{ s.eyebrow }}</p>
      <h2 id="clients-title" class="mt-2 text-xl sm:text-2xl">{{ s.title }}</h2>
    </div>
    <div class="marquee py-8" :style="{ '--marquee-time': time }">
      <ul class="marquee-track items-center gap-6 pr-6">
        <li v-for="(c, i) in row" :key="`a${i}`" class="logo-tile grid h-20 w-44 shrink-0 place-items-center rounded-lg px-5 shadow-sm ring-1 ring-black/5">
          <component :is="c.url ? 'a' : 'span'" :href="c.url || undefined" :target="c.url ? '_blank' : undefined" rel="noopener" class="grid size-full place-items-center">
            <img v-if="c.image" :src="c.image" :alt="c.name" loading="lazy" class="max-h-12 w-auto max-w-full object-contain">
            <span v-else class="text-sm font-bold text-navy-950">{{ c.name }}</span>
          </component>
        </li>
        <!-- The same logos again, hidden from screen readers, so the loop has no gap. -->
        <li v-for="(c, i) in row" :key="`b${i}`" class="logo-tile grid h-20 w-44 shrink-0 place-items-center rounded-lg px-5 shadow-sm ring-1 ring-black/5" aria-hidden="true">
          <span class="grid size-full place-items-center">
            <img v-if="c.image" :src="c.image" alt="" loading="lazy" class="max-h-12 w-auto max-w-full object-contain">
            <span v-else class="text-sm font-bold text-navy-950">{{ c.name }}</span>
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>
