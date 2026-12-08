<script setup>
// The Google map loads only after consent or an explicit click.
const { data: site } = await useSite();
const { consent } = useConsent();
const clicked = ref(false);
const mounted = ref(false);
onMounted(() => { mounted.value = true; });
const show = computed(() => mounted.value && (clicked.value || consent.value?.functional));
const query = computed(() => encodeURIComponent(site.value.mapQuery || site.value.address));
// The pinned Google Maps location (Dashboard > Settings > Map embed). A plain search is the fallback.
const src = computed(() => site.value.mapEmbedUrl || `https://www.google.com/maps?q=${query.value}&output=embed`);
</script>

<template>
  <div class="overflow-hidden rounded-3xl bg-mist">
    <iframe v-if="show" :src="src" title="Map showing the Pawil Ventures office" class="h-80 w-full border-0" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen />
    <div v-else class="grid h-80 place-content-center justify-items-center gap-3 p-6 text-center">
      <Icon name="pin" class="size-10 text-brand-700" />
      <p class="font-semibold">{{ site.address }}</p>
      <button type="button" class="btn-dark" @click="clicked = true">Show map</button>
      <a class="link" :href="`https://www.google.com/maps/search/?api=1&query=${site.mapEmbedUrl ? 'Pawil+Ventures+Limited+Kitengela' : query}`" target="_blank" rel="noopener">Open in Google Maps</a>
    </div>
  </div>
</template>
