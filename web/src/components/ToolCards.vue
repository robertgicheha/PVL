<script setup>
// Gradient feature cards with large artwork: the second design reference, in Pawil's colours.
const { data: site } = await useSite();
const cards = computed(() => [
  { title: 'Cost estimator', text: 'Get an indicative budget range', to: '/cost-estimator', icon: 'calculator', style: 'from-slate-950 to-brand-800 text-white', accent: 'text-brand-300' },
  { title: 'Book a site visit', text: 'Pick a day and time that suits you', to: '/book-a-visit', icon: 'calendar', style: 'from-brand-300 to-brand-100 text-ink', accent: 'text-ink' },
  { title: 'Request a quote', text: 'Share drawings or photos with us', to: '/get-a-quote', icon: 'pencil', style: 'from-ink to-slate-700 text-white', accent: 'text-brand-300' },
  site.value.hasProfile
    ? { title: 'Company profile', text: 'Download our profile', to: '/company-profile', icon: 'download', style: 'from-brand-700 to-brand-800 text-white', accent: 'text-white' }
    : { title: 'Our projects', text: 'See homes, fit-outs and waterproofing', to: '/projects', icon: 'building', style: 'from-brand-700 to-brand-800 text-white', accent: 'text-white' },
]);
</script>

<template>
  <ul class="grid gap-4 sm:grid-cols-2">
    <li v-for="card in cards" :key="card.to">
      <RouterLink :to="card.to" :class="card.style" class="group relative flex min-h-44 flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br p-6">
        <Icon :name="card.icon" class="pointer-events-none absolute -right-4 -bottom-6 size-40 opacity-20 transition duration-500 group-hover:-rotate-6 group-hover:scale-110" />
        <span class="max-w-52 text-xl font-bold">{{ card.title }}<span class="mt-1 block text-sm font-medium opacity-90">{{ card.text }}</span></span>
        <span :class="card.accent" class="flex items-center gap-2 text-xs font-bold tracking-wider uppercase"><Icon name="arrow" class="size-4 -rotate-45" /> Open</span>
      </RouterLink>
    </li>
  </ul>
</template>
