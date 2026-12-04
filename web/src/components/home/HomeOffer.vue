<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const icons = { 'building-contractor': 'building', 'civil-engineering': 'pencil', 'construction-management': 'calendar', 'interior-design': 'home', 'land-development': 'map', 'renovations-alterations': 'pencil', waterproofing: 'shield' };
const featured = computed(() => props.site.services.slice(0, props.s.count || 3));
const more = computed(() => props.site.services.slice(props.s.count || 3));
</script>

<template>
  <section class="band-steel" aria-labelledby="offer-title">
    <div class="wrap py-14 sm:py-20">
      <p class="eyebrow !text-brand-500">{{ s.eyebrow }}</p>
      <div class="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h2 id="offer-title" class="max-w-2xl text-2xl leading-tight font-extrabold text-white sm:text-4xl">{{ s.title }}</h2>
        <RouterLink v-if="s.button_label" :to="s.button_url || '/services'" class="link !text-brand-300">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
      </div>
      <p v-if="s.text" class="mt-3 max-w-2xl text-slate-300">{{ s.text }}</p>
      <div class="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <article v-for="svc in featured" :key="svc.slug" class="group relative flex flex-col overflow-hidden rounded-lg border border-white/10 bg-ink transition hover:border-brand-500 md:max-lg:[&:last-child:nth-child(odd)]:col-span-2">
          <img v-if="svc.image" :src="svc.image" :srcset="imageSet(svc.image)" sizes="(min-width: 1024px) 380px, 100vw" alt="" loading="lazy" width="640" height="440" class="aspect-[16/10] w-full object-cover opacity-90 transition duration-500 group-hover:scale-105 group-hover:opacity-100">
          <div class="relative flex grow flex-col p-6">
            <span class="-mt-12 mb-4 grid size-12 place-items-center rounded-lg bg-night text-brand-500 ring-1 ring-white/15"><Icon :name="icons[svc.slug] || 'building'" class="size-6" /></span>
            <h3 class="text-lg text-white"><RouterLink :to="`/services/${svc.slug}`" class="after:absolute after:inset-0">{{ svc.title }}</RouterLink></h3>
            <p class="mt-2 grow text-sm leading-relaxed text-slate-300">{{ svc.excerpt }}</p>
            <span class="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white" aria-hidden="true">Learn more <Icon name="arrow" class="size-4 text-brand-500 transition group-hover:translate-x-1" /></span>
          </div>
        </article>
      </div>
      <ul v-if="more.length" class="mt-8 flex flex-wrap items-center gap-3" aria-label="More services">
        <li class="text-sm text-slate-400">Also:</li>
        <li v-for="m in more" :key="m.slug"><RouterLink :to="`/services/${m.slug}`" class="inline-block rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-brand-500 hover:text-white">{{ m.title }}</RouterLink></li>
      </ul>
    </div>
  </section>
</template>
