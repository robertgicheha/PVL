<script setup>
defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
</script>

<template>
  <section class="band-grey" :aria-label="s.title">
    <div class="wrap flex flex-col gap-6 py-8 lg:flex-row lg:items-center lg:justify-between">
      <div class="max-w-md">
        <h2 class="text-lg leading-snug font-bold">{{ s.title }}</h2>
        <span class="mt-3 block h-1 w-10 rounded bg-brand-500" />
        <p v-if="s.text" class="mt-3 text-sm text-ink-soft">{{ s.text }}</p>
      </div>
      <ul class="flex flex-wrap items-center gap-3">
        <li v-for="l in site.locations" :key="l.slug">
          <RouterLink :to="`/locations/${l.slug}`" class="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-brand-500 hover:text-brand-700">
            <Icon name="pin" class="size-4 text-brand-700" />{{ l.title.replace(/^.* in /, '') }}
          </RouterLink>
        </li>
        <li v-for="c in home.certifications" :key="c.name" class="flex items-center gap-2 text-sm font-semibold text-ink-soft">
          <img v-if="c.image" :src="c.image" alt="" class="h-8 w-auto opacity-70 grayscale" loading="lazy">{{ c.name }}
        </li>
      </ul>
    </div>
  </section>
</template>
