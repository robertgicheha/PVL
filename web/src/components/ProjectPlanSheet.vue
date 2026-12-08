<script setup>
// "Plan of the space": two drawings side by side, with a short text and a request button, on a white band.
// Shown between two grey sections of a project page. A project without drawings shows how we would deliver it instead.
const props = defineProps({
  project: { type: Object, required: true },
  hasPlan: { type: Boolean, default: false },
});
const plan = computed(() => props.project.plan || {});
const sheets = computed(() => [
  plan.value.render && { label: 'Floor plan', src: plan.value.render },
  plan.value.drawing && { label: 'Drawing', src: plan.value.drawing },
  props.project.layout_image && { label: 'Layout', src: props.project.layout_image },
  plan.value.view3d && { label: '3D view', src: plan.value.view3d },
].filter(Boolean).filter((v, i, all) => all.findIndex((x) => x.src === v.src) === i).slice(0, 2));
const facts = computed(() => (plan.value.facts || []).map((f) => `${f.label.toLowerCase()} ${f.value}`).slice(0, 4).join(', '));
const steps = [
  ['Visit and brief', 'We see the site, listen, and agree what is needed.'],
  ['Design and price', 'Drawings, a written scope and a clear quote.'],
  ['Build', 'One accountable team, with progress shared as we go.'],
  ['Handover', 'We inspect the finished work with you.'],
];
</script>

<template>
  <section class="relative overflow-hidden bg-background">
    <span class="pointer-events-none absolute -right-4 top-10 hidden select-none text-[9rem] font-bold leading-none text-black/[0.04] [writing-mode:vertical-rl] xl:block before:content-[attr(data-word)]" data-word="Plan" aria-hidden="true"></span>
    <div v-if="sheets.length" class="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 py-14 sm:px-6 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-10">
      <figure v-for="s in sheets" :key="s.src" class="min-w-0">
        <figcaption class="mb-3 text-xs text-muted-foreground">{{ s.label }}</figcaption>
        <img :src="s.src" :alt="`${s.label} of ${project.title}`" width="1280" height="900" loading="lazy" class="aspect-[4/3] w-full rounded-lg bg-white object-contain p-2 ring-1 ring-border" />
      </figure>
      <div class="min-w-0" :class="sheets.length === 1 && 'lg:col-span-2'">
        <h2 class="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Plan of the space</h2>
        <p class="mt-4 text-sm leading-relaxed text-muted-foreground">
          The {{ project.title }} layout{{ facts ? `: ${facts}` : '' }}. Every room is drawn to scale before work starts, so the client signs off the plan, not a guess.
        </p>
        <div class="mt-7 flex flex-wrap gap-3">
          <router-link to="/get-a-quote" class="inline-flex min-h-[2.75rem] items-center border-2 border-[var(--brand-blue,#05a7e8)] px-6 text-sm font-semibold text-foreground hover:bg-[var(--btn-bg)] hover:text-white">Make a request</router-link>
          <a v-if="plan.file" :href="plan.file" download class="inline-flex min-h-[2.75rem] items-center gap-2 px-2 text-sm font-semibold text-primary hover:underline"><Icon name="download" class="size-4" />Plan (PDF)</a>
        </div>
      </div>
    </div>
    <div v-else class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-6 md:py-16">
      <h2 class="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">How we would deliver a project like this</h2>
      <ol class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <li v-for="([title, text], i) in steps" :key="title" class="border-t-2 border-[var(--brand-blue,#05a7e8)] pt-4">
          <span class="text-xs font-bold text-primary">0{{ i + 1 }}</span>
          <h3 class="mt-1 text-base font-semibold text-foreground">{{ title }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-muted-foreground">{{ text }}</p>
        </li>
      </ol>
      <router-link to="/get-a-quote" class="mt-8 inline-flex min-h-[2.75rem] items-center border-2 border-[var(--brand-blue,#05a7e8)] px-6 text-sm font-semibold text-foreground hover:bg-[var(--btn-bg)] hover:text-white">Make a request</router-link>
    </div>
  </section>
</template>
