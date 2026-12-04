<script setup>
defineProps({ reference: { type: String, required: true }, title: { type: String, default: 'Thank you. We have your enquiry.' } });
const el = ref(null);
onMounted(() => el.value?.focus());
</script>

<template>
  <div ref="el" role="status" tabindex="-1" class="rounded-2xl border border-green-300 bg-green-50 p-6">
    <h2 class="text-lg text-green-900">{{ title }}</h2>
    <p class="mt-2 text-sm text-green-900">Your reference is <strong>{{ reference }}</strong>. Please quote it if you contact us.</p>
    <slot />
  </div>
</template>
