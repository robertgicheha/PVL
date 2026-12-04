<script setup>
// A design made in the page builder (Dashboard > Website > Page builder). The HTML is cleaned by the server when it is
// saved. The builder's stylesheet is large, so it is loaded only on pages that have a design.
defineProps({ html: { type: String, required: true } });
await Promise.all([import('@myissue/vue-website-page-builder/style.css'), import('../assets/css/builder-fonts.css')]);
</script>

<template>
  <!-- Designs are made on a white canvas, so they keep it in the dark theme as well. -->
  <div class="built-page bg-[#fff] text-[#16212b] [color-scheme:light]" v-html="html" />
</template>
