<script setup>
const model = defineModel({ type: String, default: '' });
</script>

<template>
  <!-- Hidden from people and assistive technology; bots that fill it are ignored. -->
  <div class="absolute -left-[9999px]" aria-hidden="true">
    <label>Leave this empty<input v-model="model" type="text" name="website" tabindex="-1" autocomplete="off"></label>
  </div>
</template>
