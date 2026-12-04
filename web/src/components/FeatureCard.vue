<script setup>
defineProps({ item: { type: Object, required: true } });
</script>

<template>
  <article class="relative rounded-lg border border-line bg-white p-6 transition hover:border-brand-300 hover:shadow-lg">
    <Icon :name="item.icon || 'check'" class="size-10 text-brand-700" />
    <h3 class="mt-5 text-base">
      <RouterLink v-if="item.link" :to="item.link" class="after:absolute after:inset-0">{{ item.title }}</RouterLink>
      <template v-else>{{ item.title }}</template>
    </h3>
    <p class="mt-2 text-sm leading-relaxed text-ink-soft">{{ item.text }}</p>
  </article>
</template>
