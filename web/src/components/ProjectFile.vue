<script setup>
// "Project file": a row of cards on a white band, shown between two grey sections of a project page.
// Left: the stage the project is at (brief, design, approvals, build, handover) with counts. Middle: the layout drawing.
// Right: the size and scope, and the spaces in the plan. Everything comes from the project record.
const props = defineProps({
  project: { type: Object, required: true },
  photos: { type: Array, default: () => [] },
  documents: { type: Array, default: () => [] },
  hasPlan: { type: Boolean, default: false },
});
const steps = ['Brief', 'Design', 'Approvals', 'Build', 'Handover'];
const reached = computed(() => ({ proposed: 2, ongoing: 4, completed: 5 })[props.project.project_status] || 1);
const plan = computed(() => props.project.plan || {});
const views = computed(() => [
  plan.value.drawing && { id: 'drawing', label: 'Drawing', src: plan.value.drawing },
  plan.value.render && { id: 'render', label: 'Floor plan', src: plan.value.render },
  props.project.layout_image && { id: 'layout', label: 'Layout', src: props.project.layout_image },
  plan.value.view3d && { id: 'view3d', label: '3D view', src: plan.value.view3d },
].filter(Boolean).filter((v, i, all) => all.findIndex((x) => x.src === v.src) === i));
const view = ref(0);
const shown = computed(() => views.value[view.value] || views.value[0]);
const rooms = computed(() => (plan.value.rooms || []).map((r) => r.name || r.label).filter(Boolean));
const counts = computed(() => [
  { value: props.photos.length, label: props.photos.length === 1 ? 'Photo' : 'Photos' },
  rooms.value.length ? { value: rooms.value.length, label: 'Spaces planned' } : { value: props.documents.length, label: props.documents.length === 1 ? 'Document' : 'Documents' },
]);
const scope = computed(() => String(props.project.scope || '').split(/,|;| and (?=[a-z])/i).map((s) => s.trim().replace(/\.$/, '')).filter((s) => s && s.length < 50).slice(0, 6));
const facts = computed(() => (plan.value.facts || []).slice(0, 4));
</script>

<template>
  <section class="bg-background">
    <div class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-6 md:py-16">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Project file</p>
          <h2 class="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Where the project stands</h2>
        </div>
        <a v-if="hasPlan" href="#plan" class="inline-flex items-center gap-2 text-xs font-bold text-primary hover:underline">Open the plan in 3D <Icon name="arrow" class="size-4" /></a>
      </div>

      <div class="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,1fr)]">
        <!-- Stage -->
        <article class="flex flex-col rounded-xl border border-border bg-card p-5">
          <h3 class="text-base font-semibold text-foreground line-clamp-2">{{ project.title }}</h3>
          <p class="mt-6 text-4xl font-semibold tracking-tight text-foreground tabular-nums">{{ reached }}<span class="text-xl text-muted-foreground">/{{ steps.length }}</span></p>
          <p class="mt-1 text-xs text-muted-foreground">Stage: <strong class="font-semibold text-foreground">{{ steps[reached - 1] }}</strong></p>
          <ol class="keep-cols mt-4 grid grid-cols-5 gap-1" :aria-label="`Stage ${reached} of ${steps.length}`">
            <li v-for="(s, i) in steps" :key="s" class="min-w-0">
              <span class="block h-8 rounded-sm" :class="i < reached ? 'stage-done' : 'stage-todo'" aria-hidden="true"></span>
              <span class="mt-1.5 block truncate text-[10px] text-muted-foreground">{{ s }}</span>
            </li>
          </ol>
          <dl class="mt-5 grid grid-cols-2 gap-3">
            <div v-for="c in counts" :key="c.label" class="flex flex-col-reverse rounded-lg border border-border p-3">
              <dt class="text-[11px] text-muted-foreground">{{ c.label }}</dt><dd class="text-2xl font-semibold text-foreground tabular-nums">{{ c.value }}</dd>
            </div>
          </dl>
          <router-link to="/get-a-quote" class="mt-5 flex min-h-[2.75rem] items-center justify-center rounded-md bg-[var(--st-deep)] text-sm font-semibold text-white hover:bg-[var(--st-navy)]">Ask about this project</router-link>
        </article>

        <!-- Layout drawing -->
        <article class="flex min-w-0 flex-col rounded-xl border border-border bg-card p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 class="text-base font-semibold text-foreground">Layout overview</h3>
              <p class="mt-0.5 text-xs text-muted-foreground">{{ hasPlan ? 'The drawing behind the 3D plan' : 'How the space is arranged' }}</p>
            </div>
            <div v-if="views.length > 1" class="flex flex-wrap gap-1" role="group" aria-label="Choose the view">
              <button v-for="(v, i) in views" :key="v.id" type="button" class="rounded-md border px-2.5 py-1 text-[11px] font-semibold" :class="i === view ? 'border-foreground bg-foreground text-background' : 'border-border text-foreground hover:border-primary'" :aria-pressed="i === view" @click="view = i">{{ v.label }}</button>
            </div>
          </div>
          <component :is="hasPlan ? 'a' : 'div'" :href="hasPlan ? '#plan' : undefined" class="mt-4 grid grow place-items-center overflow-hidden rounded-lg bg-white p-2 ring-1 ring-border">
            <img v-if="shown" :src="shown.src" :alt="`${shown.label} of ${project.title}`" width="1280" height="900" loading="lazy" class="max-h-80 w-full object-contain" />
            <p v-else class="py-16 text-sm text-muted-foreground">The drawing is being prepared.</p>
          </component>
        </article>

        <!-- Size, scope and spaces -->
        <div class="grid gap-4">
          <article class="rounded-xl border border-border bg-card p-5">
            <h3 class="text-base font-semibold text-foreground">Size</h3>
            <p class="mt-3 text-3xl font-semibold tracking-tight text-foreground">{{ project.size_area || '—' }}</p>
            <dl v-if="facts.length" class="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div v-for="f in facts" :key="f.label" class="flex flex-col-reverse"><dt class="text-muted-foreground">{{ f.label }}</dt><dd class="font-semibold text-foreground">{{ f.value }}</dd></div>
            </dl>
          </article>
          <article class="rounded-xl border border-border bg-card p-5">
            <h3 class="text-base font-semibold text-foreground">{{ rooms.length ? 'Spaces in the plan' : 'Scope of work' }}</h3>
            <ul class="mt-3 flex flex-wrap gap-1.5">
              <li v-for="r in (rooms.length ? rooms.slice(0, 10) : scope)" :key="r" class="rounded-md bg-muted px-2 py-1 text-[11px] text-foreground">{{ r }}</li>
            </ul>
            <p v-if="!rooms.length && !scope.length" class="mt-2 text-sm text-muted-foreground">{{ project.category }}</p>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stage-done { background: repeating-linear-gradient(90deg, var(--brand-blue, #05a7e8) 0 3px, color-mix(in srgb, var(--brand-blue, #05a7e8) 70%, #fff) 3px 6px); }
.stage-todo { background: repeating-linear-gradient(90deg, var(--color-border, #e2e8f0) 0 3px, transparent 3px 6px); }
</style>
