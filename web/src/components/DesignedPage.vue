<script setup>
// A page of the website that was redesigned in the page builder. The saved design is shown, and its live blocks
// are filled with the working parts (forms, estimator, map, client logos) taken from the original page.
import { LIVE_BLOCKS } from '../composables/useCapture.js';

const props = defineProps({ path: { type: String, required: true }, original: { type: [Object, Function], default: null } });
const design = await useContent(`/api/public/design?path=${encodeURIComponent(props.path)}`);
await import('@myissue/vue-website-page-builder/style.css');
useHead({ title: () => design.value.title || 'Pawil Ventures' });

const view = ref(null);
const source = ref(null);
const router = useRouter();
const wanted = computed(() => [...new Set([...String(design.value.html).matchAll(/data-live="([a-z]+-\d+)"/g)].map((m) => m[1]))]);
let timer;

// Moves the working sections of the original page into their places in the design. All of them are found before any
// is moved, so that their numbering does not shift. Returns true when every place is filled.
function place(partial = false) {
  const holder = source.value?.querySelector(':scope > div') || source.value;
  const found = wanted.value.map((key) => {
    const [type, index] = key.split('-');
    const selector = LIVE_BLOCKS.find(([t]) => t === type)?.[1];
    const section = selector && [...(holder?.children || [])].filter((el) => el.querySelector(selector))[Number(index)];
    return [view.value?.querySelector(`[data-live="${key}"]`), section];
  });
  if (!partial && found.some(([slot, section]) => slot && !section)) return false;
  for (const [slot, section] of found) {
    if (!slot || !section) continue;
    slot.className = holder?.className || ''; // the page's own wrapper colours come along
    slot.replaceChildren(section);
  }
  return true;
}
onMounted(() => {
  mirrorSiteStyles();
  if (!wanted.value.length) return;
  let tries = 0;
  timer = setInterval(() => {
    tries += 1;
    if (tries > 3 && place(tries > 60)) clearInterval(timer);
    if (tries > 60) clearInterval(timer);
  }, 150);
});
onBeforeUnmount(() => clearInterval(timer));
// Links inside the design move around the site without reloading it.
function follow(event) {
  const link = event.target.closest?.('a[href^="/"]');
  if (!link || link.target || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  event.preventDefault();
  router.push(link.getAttribute('href'));
}
</script>

<template>
  <div>
    <div ref="view" class="designed-page" @click="follow" v-html="design.html" />
    <!-- The original page, kept out of sight: only its working sections are used. -->
    <div v-if="wanted.length && original" ref="source" hidden>
      <Suspense><component :is="original" /></Suspense>
    </div>
  </div>
</template>
