<script setup>
const { consent, decided, settingsOpen, save } = useConsent();
const custom = ref(false);
const choice = reactive({ analytics: false, marketing: false, functional: false });
watch(settingsOpen, (open) => {
  if (!open) return;
  for (const key of Object.keys(choice)) choice[key] = Boolean(consent.value?.[key]);
  custom.value = true;
});
const visible = computed(() => !decided.value || settingsOpen.value);
// Daily counts for Dashboard > Cookie consent: how often the banner is shown and its categories opened.
onMounted(() => { if (!decided.value) countBanner('shown'); });
watch(custom, (open) => { if (open) countBanner('settings'); });
const all = (value) => save({ analytics: value, marketing: value, functional: value });
const categories = [
  ['functional', 'Live chat and maps', 'Lets us load the chat window and the embedded map.'],
  ['analytics', 'Analytics', 'Google Analytics and Microsoft Clarity, to see how pages are used.'],
  ['marketing', 'Marketing', 'Measures the results of our advertising.'],
];
</script>

<template>
  <section v-if="visible" aria-label="Cookie consent" class="fixed inset-x-2 bottom-2 z-40 max-h-[85vh] overflow-y-auto rounded-2xl border border-line bg-white p-5 shadow-2xl sm:right-auto sm:left-4 sm:bottom-4 sm:max-w-md">
    <h2 class="text-base">Your privacy choices</h2>
    <p class="mt-2 text-sm text-ink-soft">We use necessary storage to run this site. With your permission we also use the categories below. Read our <RouterLink to="/privacy" class="font-semibold text-brand-700 underline">privacy policy</RouterLink>.</p>
    <fieldset v-if="custom" class="mt-3 space-y-3 text-sm">
      <legend class="sr-only">Cookie categories</legend>
      <label class="flex gap-3"><input type="checkbox" checked disabled><span><strong>Necessary</strong><br>Always on.</span></label>
      <label v-for="[key, title, text] in categories" :key="key" class="flex gap-3"><input v-model="choice[key]" type="checkbox"><span><strong>{{ title }}</strong><br>{{ text }}</span></label>
    </fieldset>
    <div class="mt-4 grid grid-cols-2 gap-2">
      <button type="button" class="btn-dark" @click="all(true)">Accept all</button>
      <button type="button" class="btn-dark" @click="all(false)">Reject all</button>
      <button v-if="custom" type="button" class="btn-line col-span-2" @click="save({ ...choice })">Save my choices</button>
      <button v-else type="button" class="btn-line col-span-2" @click="custom = true">Choose categories</button>
    </div>
  </section>
</template>
