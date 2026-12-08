<script setup>
// The page's own words from Dashboard > Pages, laid out as on the About page: the opening paragraphs beside a photo,
// then one card per <h2> heading. A page made in the page builder shows that instead.
const props = defineProps({
  page: { type: Object, required: true },
  heading: { type: String, default: '' }, // title above the opening paragraphs
  image: { type: String, default: '' },
  imageAlt: { type: String, default: '' },
  tone: { type: String, default: 'light' }, // light | white
});
const text = computed(() => {
  const [intro = '', ...parts] = String(props.page.body || '').split(/(?=<h2)/i);
  return /^\s*<h2/i.test(intro) ? { intro: '', parts: [intro, ...parts] } : { intro, parts };
});
</script>

<template>
  <BuiltPage v-if="page.builder_html" :html="page.builder_html" />
  <section v-else-if="page.body" :class="tone === 'white' ? 'bg-background' : 'st-light'">
    <div class="mx-auto w-full max-w-6xl px-6 py-14 md:py-16">
      <div v-if="text.intro" class="grid items-start gap-10" :class="image && 'lg:grid-cols-[1fr_1.1fr]'">
        <div>
          <h2 v-if="heading" class="st-title">{{ heading }}</h2>
          <div class="prose-pv mt-5 text-sm [&>:first-child]:mt-0" v-html="text.intro"></div>
        </div>
        <img v-if="image" :src="image" :srcset="imageSet(image)" sizes="(min-width: 1024px) 560px, 100vw" :alt="imageAlt" width="1080" height="720" loading="lazy" class="aspect-[3/2] w-full object-cover" />
      </div>
      <div v-if="text.parts.length" class="grid gap-5 md:grid-cols-2" :class="text.intro && 'mt-10'">
        <article v-for="(part, i) in text.parts" :key="i" class="border border-border bg-card p-6 sm:p-7">
          <div class="prose-pv text-sm [&>h2]:mt-0 [&>h2]:border-b [&>h2]:border-line [&>h2]:pb-3 [&>h2]:text-lg" v-html="part"></div>
        </article>
      </div>
    </div>
  </section>
</template>
