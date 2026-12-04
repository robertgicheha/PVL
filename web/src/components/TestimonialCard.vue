<script setup>
const props = defineProps({ item: { type: Object, required: true } });
const initials = computed(() => props.item.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join(''));
</script>

<template>
  <figure class="flex h-full flex-col rounded-3xl border border-line bg-white p-6">
    <Icon name="quote" class="size-8 text-brand-500" />
    <blockquote class="mt-3 grow text-sm leading-relaxed">{{ item.quote }}</blockquote>
    <figcaption class="mt-5 flex items-center gap-3">
      <span class="grid size-11 place-items-center rounded-full bg-ink text-sm font-bold text-white" aria-hidden="true">{{ initials }}</span>
      <span class="text-sm font-bold">{{ item.name }}
        <span class="block text-xs font-medium text-ink-soft">{{ item.source }}</span>
      </span>
    </figcaption>
  </figure>
</template>
