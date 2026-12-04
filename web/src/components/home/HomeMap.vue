<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const facts = computed(() => [[props.site.counts.projects, 'Projects in our portfolio'], [props.home.places.length, 'Counties with projects'], [props.site.services.length, 'Construction services']]);
</script>

<template>
  <section aria-labelledby="map-title" class="band-tint">
    <div class="wrap section">
    <div class="grid items-center gap-10 lg:grid-cols-2">
      <div class="mx-auto w-full max-w-md"><KenyaMap :places="home.places" /></div>
      <div>
        <p class="eyebrow">{{ s.eyebrow }}</p>
        <h2 id="map-title" class="mt-2 text-2xl leading-tight font-extrabold sm:text-4xl">{{ s.title }}</h2>
        <p class="mt-3 leading-relaxed text-ink-soft">{{ s.text }}</p>
        <dl class="mt-6 grid grid-cols-3 gap-3">
          <div v-for="[n, label] in facts" :key="label" class="flex flex-col-reverse rounded-lg border border-brand-100 bg-white p-4"><dt class="text-xs text-ink-soft">{{ label }}</dt><dd class="text-3xl font-extrabold">{{ n }}</dd></div>
        </dl>
        <ul v-if="home.places.length" class="mt-5 flex flex-wrap gap-2 text-sm" aria-label="Counties">
          <li v-for="p in home.places" :key="p.name"><RouterLink :to="{ path: '/projects', query: { county: p.name } }" class="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-semibold hover:border-brand-500"><span class="size-2 rounded-full bg-brand-500" />{{ p.name }} <span class="text-ink-soft">{{ p.total }}</span></RouterLink></li>
        </ul>
        <RouterLink v-if="s.button_label" :to="s.button_url || '/locations'" class="btn-brand mt-6">{{ s.button_label }} <Icon name="arrow" class="size-4" /></RouterLink>
      </div>
    </div>
  </div>
  </section>
</template>
