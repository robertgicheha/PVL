<script setup>
// The sidebar beside an article: categories, search, the most read articles, a "need advice?" card and photos from our
// projects. Data: /api/public/blog-extras (loaded by the page and passed in).
const props = defineProps({ extras: { type: Object, required: true }, current: { type: String, default: '' } });
const router = useRouter();
const q = ref('');
const search = () => router.push({ path: '/blog', query: q.value.trim() ? { q: q.value.trim() } : {}, hash: '#articles' });
const top = computed(() => props.extras.popular.filter((p) => p.slug !== props.current).slice(0, 5));
const small = (src) => (src?.endsWith('-1280.webp') ? src.replace('-1280.webp', '-640.webp') : src);
</script>

<template>
  <aside class="space-y-8">
    <!-- Categories -->
    <section v-if="extras.categories.length" class="st-light p-7">
      <h2 class="text-lg font-semibold text-foreground">Categories</h2>
      <ul class="mt-4">
        <li v-for="c in extras.categories" :key="c.name" class="border-b border-black/10 last:border-b-0">
          <router-link :to="{ path: '/blog', query: { category: c.name }, hash: '#articles' }" class="flex items-center justify-between gap-3 py-2.5 text-sm text-foreground hover:text-primary">
            {{ c.name }}<span class="text-xs text-muted-foreground">({{ c.posts }})</span>
          </router-link>
        </li>
      </ul>
    </section>

    <!-- Search -->
    <form role="search" class="flex border-2 border-[var(--st-navy)] bg-card" @submit.prevent="search">
      <label class="sr-only" for="blog-side-search">Search articles</label>
      <input id="blog-side-search" v-model="q" type="search" placeholder="Search articles…" class="min-w-0 grow bg-transparent px-4 py-3 text-sm text-foreground outline-none" />
      <button type="submit" class="grid w-12 place-items-center text-foreground hover:text-primary" aria-label="Search"><Icon name="search" class="size-4" /></button>
    </form>

    <!-- Most read -->
    <section v-if="top.length" class="st-light p-7">
      <h2 class="text-lg font-semibold text-foreground">Top posts</h2>
      <ol class="mt-5 space-y-5">
        <li v-for="(p, i) in top" :key="p.slug">
          <router-link :to="`/blog/${p.slug}`" class="group flex gap-4">
            <span class="w-6 shrink-0 text-3xl font-light leading-none text-foreground">{{ i + 1 }}</span>
            <span class="text-sm leading-relaxed text-foreground group-hover:text-primary line-clamp-2">{{ p.title }}</span>
          </router-link>
        </li>
      </ol>
    </section>

    <!-- Advice -->
    <section class="st-navy p-7 text-white">
      <h2 class="text-lg font-semibold">Need advice?</h2>
      <p class="mt-2 text-sm leading-relaxed text-blue-100">Talk to our team about your build, renovation or waterproofing. We reply within one working day.</p>
      <router-link to="/contact" class="st-btn mt-5 w-full">Contact us</router-link>
    </section>

    <!-- Project photos -->
    <section v-if="extras.photos.length">
      <h2 class="text-lg font-semibold text-foreground">From our sites</h2>
      <ul class="keep-cols mt-4 grid grid-cols-3 gap-1.5">
        <li v-for="p in extras.photos" :key="p.slug">
          <router-link :to="`/${p.slug}`" class="group block aspect-square overflow-hidden bg-muted" :title="p.title">
            <img :src="small(p.image)" :alt="p.image_alt || p.title" width="200" height="200" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-110" />
          </router-link>
        </li>
      </ul>
    </section>
  </aside>
</template>
