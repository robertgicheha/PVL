<template>
  <!-- THE COMPANY PROFILE: the words and buttons on one side, the brochure you can page through on the other. -->
  <section v-if="item?.file" :class="light ? 'bg-background' : 'st-navy'" aria-labelledby="profile-book-title">
    <div class="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-14 md:py-16 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.6fr)]">
      <div class="min-w-0">
        <p class="text-[11px] font-bold uppercase tracking-[0.14em]" :class="light ? 'text-primary' : 'text-brand'">Company profile</p>
        <h2 id="profile-book-title" class="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl" :class="light ? 'text-foreground' : 'text-white'">{{ heading }}</h2>
        <p class="mt-4 text-sm leading-relaxed" :class="light ? 'text-muted-foreground' : 'text-blue-100'">{{ item.excerpt }}</p>
        <ul class="mt-5 space-y-2 text-sm" :class="light ? 'text-foreground' : 'text-white'">
          <li v-for="point in points" :key="point" class="flex gap-2"><Icon name="check" class="mt-0.5 size-4 shrink-0" :class="light ? 'text-primary' : 'text-brand'" />{{ point }}</li>
        </ul>
        <div class="mt-7 flex flex-wrap gap-3">
          <a :href="item.file" download class="st-btn" @click="count"><Icon name="download" class="mr-2 size-4" />Download PDF</a>
          <router-link :to="`/downloads/${item.slug}`" class="st-btn-light min-h-[2.75rem] self-auto px-6" :class="light && 'border border-border'">Open in the reader</router-link>
        </div>
        <ShareBar class="mt-8 border-t pt-6" :class="light ? 'border-border' : 'border-white/15'" :url="url" :title="item.title" :text="item.excerpt" label="Share the profile" :dark="!light" compact />
      </div>
      <FlipBook :url="item.file" :title="item.title" :dark="!light" />
    </div>
  </section>
</template>

<script setup>
// Shown on the About and Why us pages. The document is Dashboard › Content blocks › Downloads › "company-profile".
import { computed } from 'vue';
import { useApi } from '../composables/useSite.js';
import { useRuntimeConfig } from '../composables/nuxt-compat.js';
import FlipBook from './FlipBook.vue';
import ShareBar from './ShareBar.vue';

defineProps({ heading: { type: String, default: 'Turn the pages of our company profile' }, light: Boolean });
const { data } = await useApi('/api/public/downloads/company-profile');
const item = computed(() => data.value);
const url = `${useRuntimeConfig().public.siteUrl.replace(/\/$/, '')}/downloads/company-profile`;
const points = ['Our mission, vision and values', 'The seven services we offer, from civil works to waterproofing', 'Recent projects across Kenya and the partners we work with'];
let counted = false;
function count() {
  if (counted) return;
  counted = true;
  fetch('/api/public/downloads/company-profile/count', { method: 'POST', keepalive: true }).catch(() => {});
}
</script>
