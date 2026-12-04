<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const shown = computed(() => props.site.services.slice(0, props.s.count || 5));
</script>

<template>
  <section class="bg-white" aria-labelledby="services-title">
    <div class="wrap py-14 sm:py-16">
      <p class="eyebrow">{{ s.eyebrow }}</p>
      <div class="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h2 id="services-title" class="text-2xl leading-tight font-bold sm:text-[1.7rem]">{{ s.title }}</h2>
        <RouterLink v-if="s.button_label" :to="s.button_url || '/services'" class="link">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
      </div>
      <p v-if="s.text" class="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{{ s.text }}</p>
      <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <ServiceTile v-for="svc in shown" :key="svc.slug" :service="svc" />
      </div>
    </div>
  </section>
</template>
