<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const page = computed(() => props.home.page || {});
const image = computed(() => props.home.projects[0]);
</script>

<template>
  <section aria-labelledby="who-title" class="band-tint">
    <div class="wrap section">
    <div class="grid gap-8 rounded-lg bg-white p-5 shadow-sm sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-12">
      <div class="lg:p-4">
        <p class="eyebrow">{{ s.eyebrow }}</p>
        <h2 id="who-title" class="mt-2 text-2xl leading-tight font-extrabold sm:text-4xl">{{ s.title }}</h2>
        <div class="prose-pv" v-html="page.body" />
        <ul v-if="home.blocks.about?.length" class="mt-4 space-y-3">
          <li v-for="a in home.blocks.about" :key="a.title" class="flex items-start gap-3 text-sm font-semibold">
            <span class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand-700 text-white"><Icon name="check" class="size-3.5" /></span>{{ a.title }}
          </li>
        </ul>
        <div class="mt-7 flex flex-wrap items-center gap-4">
          <RouterLink :to="s.button_url || '/about'" class="btn-brand">{{ s.button_label || 'About us' }} <Icon name="arrow" class="size-4" /></RouterLink>
          <p v-if="s.badge" class="flex items-center gap-3 rounded-lg bg-white p-3 pr-5 text-sm font-semibold shadow-sm"><span class="grid size-11 place-items-center rounded-md bg-brand-500 text-night"><Icon name="shield" class="size-6" /></span>{{ s.badge }}</p>
        </div>
      </div>
      <div v-if="image?.image" class="relative">
        <img :src="image.image" :srcset="imageSet(image.image)" sizes="(min-width: 1024px) 600px, 100vw" :alt="image.image_alt || image.title" loading="lazy" width="1280" height="720" class="aspect-[4/3] w-full rounded-lg object-cover">
        <span class="absolute -top-3 -right-3 hidden size-16 rounded-lg bg-brand-500 sm:block" aria-hidden="true" />
        <RouterLink :to="`/projects/${image.slug}`" class="absolute right-4 bottom-4 left-4 flex items-center justify-between rounded-md bg-white/95 px-4 py-3 text-sm font-semibold shadow-lg"><span>{{ image.title }}</span><Icon name="arrow" class="size-4 text-brand-700" /></RouterLink>
      </div>
    </div>
  </div>
  </section>
</template>
