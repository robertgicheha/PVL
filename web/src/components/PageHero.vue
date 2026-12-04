<script setup>
// Banner for every inner page. The background photo depends on the page: services, locations, projects and posts
// use their own image, CMS pages use their hero image, and the other pages use a banner chosen in
// Dashboard > Page banners. A blue and steel overlay keeps the white text readable on any photo.
const props = defineProps({
  title: { type: String, required: true },
  text: { type: String, default: '' },
  eyebrow: { type: String, default: '' },
  image: { type: String, default: '' },
  imageAlt: { type: String, default: '' },
  ctaLabel: { type: String, default: '' },
  ctaUrl: { type: String, default: '' },
  crumbs: { type: Array, default: () => [] },
});
const { data: site } = await useSite();
const route = useRoute();
const banner = computed(() => site.value.banners?.[route.path] || null);
const bg = computed(() => props.image || banner.value?.image || '');
const alt = computed(() => (props.image ? props.imageAlt : banner.value?.alt) || '');
const kicker = computed(() => props.eyebrow || banner.value?.eyebrow || '');
</script>

<template>
  <div class="band-steel relative isolate overflow-hidden">
    <img v-if="bg" :src="bg" :srcset="imageSet(bg)" sizes="100vw" :alt="alt" width="1280" height="720" fetchpriority="high" class="absolute inset-0 -z-20 size-full object-cover">
    <div class="absolute inset-0 -z-10" :class="bg ? 'bg-gradient-to-r from-navy-950/95 via-navy-900/80 to-navy-700/40' : ''" />
    <span class="absolute -right-20 -bottom-24 -z-10 size-72 rounded-full bg-brand-500/25 blur-3xl" aria-hidden="true" />
    <div class="wrap py-12 sm:py-16 lg:py-24">
      <nav v-if="crumbs.length" aria-label="Breadcrumb" class="mb-5 text-xs text-slate-200">
        <ol class="flex flex-wrap gap-2">
          <li><RouterLink to="/" class="underline-offset-2 hover:underline">Home</RouterLink> /</li>
          <li v-for="([name, to], i) in crumbs" :key="to">
            <RouterLink v-if="i < crumbs.length - 1" :to="to" class="underline-offset-2 hover:underline">{{ name }} /</RouterLink>
            <span v-else aria-current="page" class="font-semibold text-white">{{ name }}</span>
          </li>
        </ol>
      </nav>
      <p v-if="kicker" class="mb-3 text-xs font-bold tracking-widest text-brand-300 uppercase">{{ kicker }}</p>
      <h1 class="max-w-3xl text-3xl leading-tight font-extrabold text-white sm:text-5xl">{{ title }}</h1>
      <p v-if="text" class="mt-4 max-w-2xl text-slate-100 sm:text-lg">{{ text }}</p>
      <RouterLink v-if="ctaLabel && ctaUrl" :to="ctaUrl" class="btn mt-7 bg-brand-500 text-night hover:bg-brand-300">{{ ctaLabel }} <Icon name="arrow" class="size-4" /></RouterLink>
      <slot />
    </div>
  </div>
</template>
