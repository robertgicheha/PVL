<script setup>
defineProps({
  eyebrow: { type: String, default: '' }, title: { type: String, required: true }, text: { type: String, default: '' },
  to: { type: String, default: '' }, toLabel: { type: String, default: 'View all' },
});
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-4">
    <div class="max-w-2xl">
      <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
      <h2 class="mt-2 text-2xl leading-tight font-bold sm:text-[1.7rem]">{{ title }}</h2>
      <p v-if="text" class="mt-2 text-sm leading-relaxed text-ink-soft">{{ text }}</p>
    </div>
    <RouterLink v-if="to" :to="to" class="link">{{ toLabel }} <Icon name="arrow" class="size-4" /></RouterLink>
  </div>
</template>
