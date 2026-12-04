<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section class="bg-brand-500 text-night" aria-label="Request a quote">
    <div class="wrap flex flex-col items-start justify-between gap-6 py-10 sm:flex-row sm:items-center">
      <div class="flex items-center gap-5">
        <Icon name="building" class="hidden size-16 shrink-0 opacity-30 sm:block" />
        <div>
          <h2 class="text-2xl font-extrabold sm:text-3xl">{{ s.title }}</h2>
          <p class="mt-1 text-night">{{ s.text }}</p>
        </div>
      </div>
      <div class="flex flex-wrap gap-3">
        <RouterLink :to="s.button_url || '/get-a-quote'" class="btn bg-night text-white hover:bg-ink">{{ s.button_label || 'Request a quote' }} <Icon name="arrow" class="size-4" /></RouterLink>
        <a :href="`tel:${site.phone?.replace(/\s/g, '')}`" class="btn border border-night/40 hover:bg-night/10"><Icon name="phone" class="size-4" /> {{ site.phone }}</a>
      </div>
    </div>
  </section>
</template>
