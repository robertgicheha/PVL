<script setup>
defineOptions({ inheritAttrs: false });
const model = defineModel({ type: [String, Number], default: '' });
const props = defineProps({
  label: { type: String, required: true },
  as: { type: String, default: 'input' },
  options: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  optional: Boolean,
  // AI writing help: on for long text boxes in the dashboard, never on the public website.
  ai: { type: Boolean, default: undefined },
});
const route = useRoute();
const withAi = computed(() => route.path.startsWith('/admin') && (props.ai ?? props.as === 'textarea'));
const id = useId();
</script>

<template>
  <div>
    <div class="flex items-end justify-between gap-2">
      <label :for="id" class="label">{{ label }} <span v-if="optional" class="font-normal text-ink-soft">(optional)</span></label>
      <AiButton v-if="withAi" class="mb-1" :current="model" :context="label" @use="(v) => (model = v)" />
    </div>
    <select v-if="as === 'select'" :id="id" v-model="model" class="input" v-bind="$attrs" :aria-invalid="!!error" :aria-describedby="error ? `${id}-error` : undefined">
      <option value="">Please choose</option>
      <option v-for="option in options" :key="option" :value="option">{{ option }}</option>
    </select>
    <textarea v-else-if="as === 'textarea'" :id="id" v-model="model" class="input" rows="4" v-bind="$attrs" :aria-invalid="!!error" :aria-describedby="error ? `${id}-error` : undefined" />
    <input v-else :id="id" v-model="model" class="input" v-bind="$attrs" :aria-invalid="!!error" :aria-describedby="error ? `${id}-error` : undefined">
    <p v-if="error" :id="`${id}-error`" class="error-text">{{ error }}</p>
  </div>
</template>
