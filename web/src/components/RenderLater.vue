<script setup>
// Shows its content when it is the turn of section `step` (see composables/useRenderSteps.js).
const props = defineProps({ step: { type: Number, required: true } });
const ready = renderStep(props.step);
</script>

<template>
  <slot v-if="ready" />
</template>
