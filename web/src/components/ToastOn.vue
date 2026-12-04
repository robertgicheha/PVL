<script setup>
// Turns a page's message into a toast whenever it changes.
import { toast } from '../composables/useToast.js';

const props = defineProps({ type: { type: String, default: 'error' }, text: { type: [String, Object], default: '' } });
watch(() => props.text, (value) => { if (value) toast[props.type](value); }, { immediate: true });
</script>

<template><span hidden /></template>
