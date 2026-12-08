<template>
  <!-- PROJECT DOCUMENTS: the list and share buttons on one side, the selected PDF to page through on the other (as the
       company profile on the About page). Files that are not PDFs are listed for download. -->
  <section id="documents" class="scroll-mt-20" :class="light ? 'st-light' : 'st-navy'" aria-labelledby="project-docs-title">
    <div class="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-14 md:py-16" :class="current && 'lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.6fr)]'">
      <div class="min-w-0">
        <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-brand">Project documents</p>
        <h2 id="project-docs-title" class="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl" :class="light ? 'text-foreground' : 'text-white'">{{ current ? current.title || fileName(current.url) : 'Documents' }}</h2>
        <p class="mt-4 text-sm leading-relaxed" :class="sub">Drawings and documents for {{ project.title }}. Turn the pages here, download them or share a link.</p>

        <ul class="mt-6 space-y-2">
          <li v-for="(d, i) in documents" :key="d.url">
            <div class="flex items-center gap-3 border p-3" :class="i === selected ? 'border-[var(--brand-blue,#05a7e8)] ' + (light ? 'bg-card' : 'bg-white/10') : light ? 'border-border bg-card/60' : 'border-white/15'">
              <span class="grid size-10 shrink-0 place-items-center bg-[var(--brand-light,#f0f4f4)] ring-1 ring-black/5 text-[10px] font-bold uppercase text-primary">{{ d.kind === 'pdf' ? 'PDF' : extension(d.url) }}</span>
              <button v-if="d.kind === 'pdf'" type="button" class="min-w-0 grow text-left" :aria-pressed="i === selected" @click="choose(i)">
                <span class="block truncate text-sm font-semibold" :class="light ? 'text-foreground' : 'text-white'">{{ d.title || fileName(d.url) }}</span>
                <span class="text-xs" :class="sub">{{ sizeText(d.size) }}<template v-if="i === selected"> · Open</template></span>
              </button>
              <span v-else class="min-w-0 grow">
                <span class="block truncate text-sm font-semibold" :class="light ? 'text-foreground' : 'text-white'">{{ d.title || fileName(d.url) }}</span>
                <span class="text-xs" :class="sub">{{ sizeText(d.size) }}</span>
              </span>
              <a :href="d.url" download class="shrink-0 border px-3 py-1.5 text-xs font-semibold" :class="light ? 'border-border text-foreground hover:border-primary hover:text-primary' : 'border-white/30 text-white hover:bg-white hover:text-[var(--st-navy)]'">Download<span class="sr-only"> {{ d.title || fileName(d.url) }}</span></a>
            </div>
          </li>
        </ul>

        <div v-if="current" class="mt-7 flex flex-wrap gap-3">
          <a :href="current.url" download class="st-btn"><Icon name="download" class="mr-2 size-4" />Download PDF</a>
          <a :href="current.url" target="_blank" rel="noopener" class="st-btn-light min-h-[2.75rem] self-auto px-6" :class="light && 'border border-border'">Open in a new tab</a>
        </div>
        <ShareBar class="mt-8 border-t pt-6" :class="light ? 'border-border' : 'border-white/15'" :url="shareUrl" :title="`${current?.title || 'Documents'}: ${project.title}`" :text="project.excerpt" label="Share this document" :dark="!light" compact />
      </div>
      <FlipBook v-if="current" :key="current.url" :url="current.url" :title="current.title || project.title" :dark="!light" />
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import FlipBook from './FlipBook.vue';
import ShareBar from './ShareBar.vue';

const props = defineProps({
  project: { type: Object, required: true },
  documents: { type: Array, required: true }, // [{ url, title, kind, size }]
  pageUrl: { type: String, required: true }, // full address of the project page
  light: { type: Boolean, default: false }, // light band, when dark bands sit either side
});
const sub = computed(() => (props.light ? 'text-muted-foreground' : 'text-blue-100'));
const route = useRoute();
const router = useRouter();

const pdfs = computed(() => props.documents.map((d, i) => (d.kind === 'pdf' ? i : -1)).filter((i) => i >= 0));
// A shared link (?doc=2#documents) opens that document.
const asked = Number.parseInt(String(route.query.doc || ''), 10) - 1;
const selected = ref(pdfs.value.includes(asked) ? asked : pdfs.value[0] ?? -1);
const current = computed(() => props.documents[selected.value] || null);
const shareUrl = computed(() => (current.value ? `${props.pageUrl}?doc=${selected.value + 1}#documents` : `${props.pageUrl}#documents`));

function choose(i) {
  selected.value = i;
  router.replace({ query: { ...route.query, doc: i + 1 }, hash: '#documents' });
}

const fileName = (url) => decodeURIComponent(String(url).split('/').pop() || '').replace(/-[0-9a-f]{8}(\.\w+)$/, '$1');
const extension = (url) => (String(url).split('.').pop() || 'file').slice(0, 4);
const sizeText = (bytes) => (!bytes ? '' : bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
</script>
