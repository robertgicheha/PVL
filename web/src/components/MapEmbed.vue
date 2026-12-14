<script setup>
// The Google map loads always (no consent required).
const { data: site } = await useSite();
const query = computed(() => encodeURIComponent(site.value.mapQuery || site.value.address));
// The pinned Google Maps location (Dashboard > Settings > Map embed). A plain search is the fallback.
const src = computed(() => site.value.mapEmbedUrl || `https://www.google.com/maps?q=${query.value}&output=embed`);
</script>

<template>
  <div class="overflow-hidden rounded-3xl bg-mist">
    <iframe :src="src" title="Map showing the Pawil Ventures office" class="h-80 w-full border-0" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen />
  </div>
</template>
