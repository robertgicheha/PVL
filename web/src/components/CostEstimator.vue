<script setup>
// Interactive budget estimator for the home page. The rates stay on the server: every change asks
// /api/estimate for the range after a short pause. Hidden until the estimator is switched on.
const available = ref(false);
const approved = ref(true);
const types = ref([]);
const finishes = ref([]);
const input = reactive({ type: '', finish: '', area: 150 });
const result = ref(null);
const busy = ref(false);
const failed = ref(false);
let timer;
let latest = 0;

onMounted(async () => {
  try {
    const config = await $fetch('/api/estimator');
    available.value = Boolean(config.available);
    approved.value = Boolean(config.approved);
    types.value = config.types || [];
    finishes.value = config.finishes || [];
    input.type = types.value[0] || '';
    input.finish = finishes.value[Math.min(1, finishes.value.length - 1)] || '';
    if (available.value) calculate();
  } catch { available.value = false; }
});

async function calculate() {
  const id = ++latest;
  busy.value = true;
  try {
    const out = await $fetch('/api/estimate', { method: 'POST', headers: { 'x-requested-with': 'pawil' }, body: { ...input } });
    if (id === latest) { result.value = out; failed.value = false; }
  } catch { if (id === latest) failed.value = true; } finally { if (id === latest) busy.value = false; }
}
watch(input, () => { clearTimeout(timer); timer = setTimeout(calculate, 450); });
onBeforeUnmount(() => clearTimeout(timer));
defineExpose({ available });
</script>

<template>
  <div v-if="available" data-live="estimator" class="rounded-md border border-border bg-card p-5 text-foreground sm:p-6">
    <p v-if="!approved" role="note" class="mb-4 rounded border border-amber-400 bg-amber-100 p-3 text-xs font-semibold text-amber-950">Preview only: sample rates awaiting confirmation. They are not Pawil Ventures prices.</p>
    <fieldset>
      <legend class="text-xs font-bold text-foreground">Building type</legend>
      <div class="mt-2 flex flex-wrap gap-2">
        <label v-for="t in types" :key="t" class="cursor-pointer">
          <input v-model="input.type" type="radio" name="est-type" :value="t" class="peer sr-only">
          <span class="inline-flex min-h-10 items-center rounded-md border border-border px-4 text-xs peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:font-semibold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">{{ t }}</span>
        </label>
      </div>
    </fieldset>
    <fieldset class="mt-5">
      <legend class="text-xs font-bold text-foreground">Finish level</legend>
      <div class="mt-2 flex flex-wrap gap-2">
        <label v-for="f in finishes" :key="f" class="cursor-pointer">
          <input v-model="input.finish" type="radio" name="est-finish" :value="f" class="peer sr-only">
          <span class="inline-flex min-h-10 items-center rounded-md border border-border px-4 text-xs peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:font-semibold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">{{ f }}</span>
        </label>
      </div>
    </fieldset>
    <div class="mt-5">
      <label for="est-area" class="flex items-baseline justify-between text-xs font-bold text-foreground">Floor area <span class="text-base font-bold text-primary">{{ Number(input.area).toLocaleString('en-KE') }} m²</span></label>
      <input id="est-area" v-model.number="input.area" type="range" min="20" max="1000" step="10" class="mt-2 w-full accent-brand-500">
      <div class="flex justify-between text-xs text-muted-foreground"><span>20 m²</span><span>1,000 m²</span></div>
    </div>
    <div class="mt-6 rounded-md bg-muted/60 p-5" role="status" aria-live="polite">
      <p class="text-xs tracking-widest text-muted-foreground uppercase">Indicative budget range</p>
      <p v-if="result" class="mt-1 text-2xl leading-tight font-bold sm:text-3xl" :class="busy && 'opacity-60'">{{ money(result.low) }} <span class="text-primary">–</span> {{ money(result.high) }}</p>
      <p v-else-if="failed" class="mt-1 text-sm text-red-700">We could not calculate that. Try a different size, or request a quote.</p>
      <p v-else class="mt-1 text-sm text-muted-foreground">Calculating…</p>
      <p class="mt-2 text-xs text-muted-foreground">Excludes land, professional and approval fees. Site conditions and design can change the cost significantly.</p>
    </div>
    <div class="mt-5 flex flex-wrap gap-3">
      <RouterLink to="/get-a-quote" class="btn-brand">Get an exact quote <Icon name="arrow" class="size-4" /></RouterLink>
      <RouterLink to="/cost-estimator" class="btn-line">Full estimator</RouterLink>
    </div>
  </div>
</template>
