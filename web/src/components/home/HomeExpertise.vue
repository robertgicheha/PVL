<script setup>
// "Our expertise": a row of line icons with a heading and a sentence each. Items come from Cards and blocks (group: expertise).
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const items = computed(() => (props.home.blocks.expertise || []).slice(0, props.s.count || 5));
</script>

<template>
  <section v-if="items.length" class="band-navy" aria-labelledby="expertise-title">
    <div class="wrap py-14 sm:py-16">
      <h2 id="expertise-title" class="text-center !font-sans text-sm font-bold tracking-[0.3em] text-brand-300 uppercase">{{ s.title }}</h2>
      <ul class="mt-10 grid gap-y-10 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:divide-x lg:divide-white/15">
        <li v-for="i in items" :key="i.title" class="px-6 text-center">
          <Icon :name="i.icon || 'building'" class="mx-auto size-11 text-brand-300" />
          <h3 class="mt-4 font-[family-name:var(--font-display)] text-lg leading-snug font-semibold text-white">{{ i.title }}</h3>
          <p class="mx-auto mt-2 max-w-52 text-sm leading-relaxed text-slate-300">{{ i.text }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>
