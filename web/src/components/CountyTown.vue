<script setup>
// County, then town: the county list is fetched from the API when the form appears, and the towns of the chosen
// county are fetched when a county is picked. "Other" lets the visitor type a place that is not listed.
const county = defineModel('county', { type: String, default: '' });
const town = defineModel('town', { type: String, default: '' });
const other = defineModel('townOther', { type: Boolean, default: false });
defineProps({ errors: { type: Object, default: () => ({}) } });

const counties = ref([]);
const towns = ref([]);
const choice = ref('');
const loading = ref(false);
const failed = ref('');
const id = useId();
const OTHER = '__other';
let latest = 0; // only the newest county request may fill the town list

onMounted(async () => {
  try { counties.value = await $fetch('/api/public/geo/counties'); } catch { failed.value = 'The county list could not be loaded. Please refresh the page.'; }
  if (county.value) await loadTowns(county.value, true);
});

async function loadTowns(name, keep = false) {
  const mine = ++latest;
  towns.value = [];
  if (!keep) { choice.value = ''; town.value = ''; other.value = false; }
  if (!name) return;
  loading.value = true;
  try {
    const res = await $fetch(`/api/public/geo/counties/${encodeURIComponent(name)}/towns`);
    if (mine !== latest) return;
    towns.value = res.towns.map((t) => t.name);
    if (keep && town.value) choice.value = towns.value.includes(town.value) ? town.value : OTHER;
  } catch { if (mine === latest) failed.value = 'The towns could not be loaded. Choose Other and type the town.'; } finally { if (mine === latest) loading.value = false; }
}
function pickCounty(event) { const name = event.target.value; county.value = name; loadTowns(name); }
function pickTown(event) {
  choice.value = event.target.value;
  other.value = choice.value === OTHER;
  town.value = other.value ? '' : choice.value;
}
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <div>
      <label :for="`${id}-county`" class="label">County</label>
      <select :id="`${id}-county`" class="input" :value="county" required :aria-invalid="!!errors.county" @change="pickCounty">
        <option value="">Choose a county</option>
        <option v-for="c in counties" :key="c.code" :value="c.name">{{ c.name }}</option>
      </select>
      <p v-if="errors.county" class="error-text">{{ errors.county }}</p>
    </div>
    <div>
      <label :for="`${id}-town`" class="label">Town or area</label>
      <select :id="`${id}-town`" class="input" :value="choice" required :disabled="!county || loading" :aria-invalid="!!errors.town" @change="pickTown">
        <option value="">{{ !county ? 'Choose a county first' : loading ? 'Loading towns…' : 'Choose a town' }}</option>
        <option v-for="t in towns" :key="t" :value="t">{{ t }}</option>
        <option v-if="county && !loading" :value="OTHER">Other (type it below)</option>
      </select>
      <p v-if="errors.town" class="error-text">{{ errors.town }}</p>
    </div>
    <div v-if="other" class="sm:col-span-2">
      <label :for="`${id}-other`" class="label">Type the town or area</label>
      <input :id="`${id}-other`" v-model="town" class="input" required maxlength="80" autocomplete="off">
    </div>
    <p v-if="failed" role="alert" class="error-text sm:col-span-2">{{ failed }}</p>
  </div>
</template>
