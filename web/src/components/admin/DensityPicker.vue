<script setup>
import { DENSITIES, useDensity } from '../../composables/useGrid.js';

const { density, setDensity } = useDensity();
</script>

<template>
  <div class="segmented" role="group" aria-label="Cards per row">
    <button v-for="n in DENSITIES" :key="n" type="button" :class="density === n && 'is-on'" :aria-pressed="density === n" :title="`${n} across, ${n} rows to a page`" @click="setDensity(n)">{{ n }}×{{ n }}</button>
  </div>
</template>
