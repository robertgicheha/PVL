<script setup>
const props = defineProps({ s: { type: Object, required: true }, home: { type: Object, required: true }, site: { type: Object, required: true } });
const stage = { proposed: 'Proposed design', ongoing: 'Ongoing', completed: 'Completed' };
const specs = (p) => [['Category', p.category], ['Location', p.county], ['Stage', stage[p.project_status]], ['Client type', p.client_type], ['Duration', p.duration]]
  .filter(([, v]) => v).slice(0, 4);
const shown = computed(() => props.home.projects.slice(0, props.s.count || 4));
</script>

<template>
  <section class="band-grey" aria-labelledby="spot-title">
    <div class="wrap section">
      <p class="eyebrow">{{ s.eyebrow }}</p>
      <h2 id="spot-title" class="mt-2 text-2xl leading-tight font-extrabold sm:text-4xl">{{ s.title }}</h2>
      <p v-if="s.text" class="mt-2 text-ink-soft">{{ s.text }}</p>
      <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article v-for="p in shown" :key="p.slug" class="group relative overflow-hidden rounded-lg border border-line bg-white transition hover:shadow-lg">
          <div class="aspect-[4/3] overflow-hidden bg-line">
            <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw" :alt="p.image_alt || p.title" loading="lazy" width="640" height="480" class="size-full object-cover transition duration-500 group-hover:scale-105">
          </div>
          <div class="p-4">
            <h3 class="text-base leading-snug"><RouterLink :to="`/projects/${p.slug}`" class="after:absolute after:inset-0">{{ p.title }}</RouterLink></h3>
            <dl class="mt-3 divide-y divide-line text-sm">
              <div v-for="[k, v] in specs(p)" :key="k" class="flex justify-between gap-3 py-2"><dt class="text-ink-soft">{{ k }}</dt><dd class="text-right font-semibold">{{ v }}</dd></div>
            </dl>
          </div>
        </article>
      </div>
      <div v-if="s.button_label" class="mt-8 text-center"><RouterLink :to="s.button_url || '/projects'" class="btn border border-line bg-white hover:border-brand-500">{{ s.button_label }} <Icon name="arrow" class="size-4 text-brand-700" /></RouterLink></div>
    </div>
  </section>
</template>
