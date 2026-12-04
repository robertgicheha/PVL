<script setup>
defineProps({ steps: { type: Array, required: true }, bg: { type: String, default: 'ring-white' } });
</script>

<template>
  <ol class="relative grid gap-8 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:gap-4">
    <li v-for="(s, i) in steps" :key="s.title" class="relative text-center">
      <span v-if="i < steps.length - 1" class="absolute top-6 left-1/2 hidden h-0.5 w-full bg-brand-100 lg:block" aria-hidden="true" />
      <span class="relative mx-auto grid size-12 place-items-center rounded-full bg-brand-700 text-lg font-bold text-white ring-8" :class="bg">{{ i + 1 }}</span>
      <h3 class="mt-4 text-base">{{ s.title }}</h3>
      <p class="mx-auto mt-2 max-w-52 text-sm text-ink-soft">{{ s.text }}</p>
    </li>
  </ol>
</template>
