<script setup>
const form = defineModel({ type: Object, required: true });
defineProps({ errors: { type: Object, default: () => ({}) }, phoneOptional: Boolean });
</script>

<template>
  <div class="@container">
  <div class="grid gap-4 @md:grid-cols-2">
    <div class="@md:col-span-2"><FormField v-model="form.name" label="Your name" autocomplete="name" required :error="errors.name" /></div>
    <FormField v-model="form.phone" label="Phone or WhatsApp" type="tel" autocomplete="tel" :required="!phoneOptional" :optional="phoneOptional" :error="errors.phone" />
    <FormField v-model="form.email" label="Email" type="email" autocomplete="email" optional :error="errors.email" />
    <div class="@md:col-span-2">
      <label class="flex gap-3 text-sm text-ink-soft">
        <input v-model="form.consent" type="checkbox" required class="mt-1 size-4 shrink-0">
        <span>I agree that Pawil Ventures may use these details to respond to me, as described in the <RouterLink to="/privacy" class="font-semibold text-brand-700 underline" target="_blank">privacy policy</RouterLink>.</span>
      </label>
      <p v-if="errors.consent" class="error-text">{{ errors.consent }}</p>
    </div>
  </div>
  </div>
</template>
