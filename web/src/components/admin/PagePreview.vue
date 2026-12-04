<script setup>
// Shows the content being edited as it will read on the website, in a desktop or a phone width.
// An iframe is used so that the phone view really behaves like a phone.
const props = defineProps({
  title: { type: String, default: '' }, kicker: { type: String, default: '' }, intro: { type: String, default: '' },
  image: { type: String, default: '' }, body: { type: String, default: '' }, byline: { type: String, default: '' },
});
const device = ref('desktop');
const widths = { desktop: 1200, mobile: 390 };
const box = ref(null);
const room = ref(700);
const scale = computed(() => Math.min(1, room.value / widths[device.value]));
const HEIGHT = 620;

const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Scripts, event handlers and frames are removed before showing what is being typed.
function clean(html) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  doc.querySelectorAll('script,iframe,object,embed,link,meta,style').forEach((n) => n.remove());
  doc.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((a) => { if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) n.removeAttribute(a.name); }));
  return doc.body.innerHTML;
}
const styles = ref('');
const source = computed(() => `<!doctype html><html lang="en"><head><meta charset="utf-8"><base href="${location.origin}/">${styles.value}</head>
<body style="margin:0;background:#fff"><div class="site-shell">
<article style="max-width:46rem;margin:0 auto;padding:2.5rem 1.25rem">
${props.kicker ? `<p class="eyebrow">${esc(props.kicker)}</p>` : ''}
<h1 class="text-3xl sm:text-4xl" style="margin:.5rem 0">${esc(props.title || 'Untitled')}</h1>
${props.intro ? `<p class="text-lg text-ink-soft">${esc(props.intro)}</p>` : ''}
${props.byline ? `<p class="text-xs text-ink-soft" style="margin-top:.75rem">${esc(props.byline)}</p>` : ''}
${props.image ? `<img src="${esc(props.image)}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:.6rem;margin:1.25rem 0">` : ''}
<div class="prose-pv">${clean(props.body) || '<p style="color:#94a3b8">Your content will appear here.</p>'}</div>
</article></div></body></html>`);

let observer;
onMounted(() => {
  styles.value = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((n) => n.outerHTML).join('');
  observer = new ResizeObserver(([entry]) => { room.value = entry.contentRect.width; });
  observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div class="space-y-3">
    <div class="segmented" role="group" aria-label="Preview size">
      <button type="button" :class="device === 'desktop' && 'is-on'" :aria-pressed="device === 'desktop'" @click="device = 'desktop'"><Icon name="monitor" class="size-4" />Desktop</button>
      <button type="button" :class="device === 'mobile' && 'is-on'" :aria-pressed="device === 'mobile'" @click="device = 'mobile'"><Icon name="phone" class="size-4" />Mobile</button>
    </div>
    <div ref="box" class="overflow-hidden rounded-xl border border-[var(--adm-line)] bg-[var(--adm-soft)]" :style="{ height: `${HEIGHT}px` }">
      <iframe :title="`${device} preview`" :srcdoc="source" sandbox="allow-same-origin" class="mx-auto block origin-top-left border-0 bg-white" :style="{ width: `${widths[device]}px`, height: `${HEIGHT / scale}px`, transform: `scale(${scale})`, marginLeft: `${Math.max(0, (room - widths[device] * scale) / 2)}px` }" />
    </div>
  </div>
</template>
