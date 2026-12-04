<script setup>
defineProps({ faqs: { type: Array, required: true } });
</script>

<template>
  <div class="space-y-3">
    <details v-for="faq in faqs" :key="faq.question" class="group rounded-2xl bg-mist p-5">
      <summary class="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
        {{ faq.question }}<Icon name="chevron" class="size-5 shrink-0 transition group-open:rotate-180" />
      </summary>
      <p class="mt-3 text-sm leading-relaxed text-ink-soft">{{ faq.answer }}</p>
    </details>
  </div>
</template>
