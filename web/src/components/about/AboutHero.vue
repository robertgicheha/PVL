<script setup>
// The About-page hero: photo on the right, shade, breadcrumb, title, intro and one button. Leaves room underneath for
// the cards that overlap it (AboutCards). Used by the About-style pages.
defineProps({
  title: { type: String, required: true },
  excerpt: { type: String, default: '' },
  image: { type: String, default: '' },
  imageAlt: { type: String, default: '' },
  crumbs: { type: Array, default: () => [] }, // [[name, path], ...] after Home
  eyebrow: { type: String, default: '' },
  button: { type: Object, default: () => ({ label: 'Learn More', to: '#more' }) },
  overlap: { type: Boolean, default: true }, // room for overlapping cards
});
</script>

<template>
  <section class="st-hero relative isolate overflow-hidden">
    <img v-if="image" :src="image" :srcset="imageSet(image)" sizes="100vw" :alt="imageAlt" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover" />
    <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
    <div class="mx-auto flex w-full max-w-6xl flex-col justify-center px-6 pt-14" :class="overlap ? 'min-h-[30rem] pb-40 lg:min-h-[36rem]' : 'min-h-[24rem] pb-14 lg:min-h-[28rem]'">
      <nav aria-label="Breadcrumb" class="mb-6 text-xs text-blue-100">
        <router-link to="/" class="hover:underline">Home</router-link>
        <template v-for="([name, to], i) in crumbs" :key="to"> /
          <router-link v-if="i < crumbs.length - 1" :to="to" class="hover:underline">{{ name }}</router-link>
          <span v-else aria-current="page" class="font-semibold text-white">{{ name }}</span>
        </template>
      </nav>
      <p v-if="eyebrow" class="mb-4 text-[11px] font-bold uppercase tracking-[0.12em] text-[#cfe9fb]">{{ eyebrow }}</p>
      <h1 class="max-w-2xl text-4xl font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">{{ title }}</h1>
      <p v-if="excerpt" class="mt-5 max-w-lg text-base leading-relaxed text-blue-50 sm:text-lg">{{ excerpt }}</p>
      <div v-if="button?.label" class="mt-8">
        <a v-if="button.to.startsWith('#')" :href="button.to" class="st-btn">{{ button.label }}</a>
        <router-link v-else :to="button.to" class="st-btn">{{ button.label }}</router-link>
      </div>
    </div>
  </section>
</template>
