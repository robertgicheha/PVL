<script setup>
// BRAND COLOURS. The website reads these when it loads (composables/useBrand.js) and recolours every page and button.
import { brandVariables, contrast, mix, readable } from '../../../composables/useBrand.js';

const { data, error: loadError, load } = useAdminData('/api/admin/settings');
const form = reactive({});
const error = ref('');
const notice = ref('');
watch(data, (v) => { if (v) Object.assign(form, v.themeDefaults, v.theme || {}); }, { immediate: true });

const COLOURS = [
  ['primary', 'Brand blue (main colour)', 'Links, icons, highlights, figures'],
  ['secondary', 'Brand grey', 'Dark bands, header and footer, and body text tint'],
  ['light', 'Brand white (page background)', 'Light sections of every page'],
];
const BUTTONS = [
  ['buttonBg', 'Button background', 'Every main button on the website'],
  ['buttonText', 'Button text', ''],
  ['buttonHover', 'Button background on hover', 'Leave blank for a slightly darker shade'],
];
const OPTIONAL = [
  ['linkColor', 'Link and highlight text', 'Leave blank: a darker blue is used automatically where the brand blue is too light to read'],
  ['darkBand', 'Dark bands', 'Leave blank for deep shades of the button blue (dark mode always uses the brand grey)'],
  ['headingColor', 'Headings and body text', 'Leave blank for a dark shade of the brand grey'],
];
const valid = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
const vars = computed(() => brandVariables(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, k === 'buttonRadius' ? v : (valid(v) ? v : '')]))));

// Readability checks (WCAG AA: 4.5 for normal text, 3 for large or bold text).
const checks = computed(() => {
  if (!valid(form.buttonBg) || !valid(form.buttonText)) return [];
  const hover = valid(form.buttonHover) ? form.buttonHover : mix(form.buttonBg, '#000000', 0.14);
  return [
    ['Button text on button', contrast(form.buttonText, form.buttonBg)],
    ['Button text on hover colour', contrast(form.buttonText, hover)],
    ['Body text on page background', contrast(vars.value['--color-foreground'] || '#2b2c2c', form.light)],
    ['Links on white', contrast(valid(form.linkColor) ? form.linkColor : readable(form.primary), '#ffffff')],
  ].map(([label, ratio]) => ({ label, ratio: Math.round(ratio * 100) / 100, level: ratio >= 4.5 ? 'good' : ratio >= 3 ? 'large' : 'poor' }));
});
function fixButtonText() {
  form.buttonText = contrast('#FFFFFF', form.buttonBg) >= contrast('#111111', form.buttonBg) ? '#FFFFFF' : '#111111';
}
function darkerButton() { form.buttonBg = readable(form.buttonBg, form.buttonText, 4.5).toUpperCase(); }
function reset() { Object.assign(form, data.value.themeDefaults); }

async function save() {
  error.value = ''; notice.value = '';
  try {
    await adminFetch('/api/admin/settings/theme', { method: 'PUT', body: form });
    await load();
    notice.value = 'Saved. Open the website (or reload it) to see the new colours.';
  } catch (e) { error.value = errorText(e); }
}
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Settings</template>
    </DashHero>
    <SettingsTabs />
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />
    <div v-if="data" class="grid gap-5 xl:grid-cols-[1fr_26rem]">
      <form class="panel space-y-6" @submit.prevent="save">
        <div>
          <h2>Brand colours</h2>
          <p class="mt-1 text-sm text-ink-soft">Official colours: blue #05A7E8, white #F0F4F4, grey #4E4F50. Changes apply to the whole website.</p>
        </div>
        <fieldset v-for="[group, list] in [['Brand', COLOURS], ['Buttons', BUTTONS], ['Advanced (optional)', OPTIONAL]]" :key="group" class="space-y-3">
          <legend class="label">{{ group }}</legend>
          <div v-for="[key, label, help] in list" :key="key" class="flex flex-wrap items-center gap-3">
            <input type="color" :value="valid(form[key]) ? form[key] : '#ffffff'" class="h-10 w-14 cursor-pointer rounded border border-[var(--adm-line)]" :aria-label="`${label}: colour picker`" @input="form[key] = $event.target.value.toUpperCase()">
            <input v-model="form[key]" class="input w-28 font-mono uppercase" maxlength="7" :aria-label="`${label}: hex code`" :placeholder="group.startsWith('Adv') || key === 'buttonHover' ? 'automatic' : '#000000'">
            <span class="min-w-0 grow"><span class="block text-sm font-semibold">{{ label }}</span><span v-if="help" class="block text-xs text-ink-soft">{{ help }}</span></span>
            <button v-if="form[key] && (group.startsWith('Adv') || key === 'buttonHover')" type="button" class="link text-xs" @click="form[key] = ''">Automatic</button>
          </div>
          <label v-if="group === 'Buttons'" class="block text-sm">Button corner rounding: {{ form.buttonRadius }} px
            <input v-model.number="form.buttonRadius" type="range" min="0" max="30" class="w-full max-w-sm">
          </label>
        </fieldset>
        <div class="flex flex-wrap gap-2">
          <button class="btn-dark"><Icon name="save" class="size-4" />Save colours</button>
          <button type="button" class="btn-line" @click="reset">Use the official brand colours</button>
        </div>
      </form>

      <aside class="space-y-5">
        <section class="panel space-y-3">
          <h2>Preview</h2>
          <div class="overflow-hidden rounded-lg border border-[var(--adm-line)] text-[13px]" :style="vars">
            <div class="flex items-center justify-between px-4 py-3 text-white" :style="{ background: vars['--st-deep'] }"><strong>Pawil Ventures</strong><span class="opacity-80">About · Projects · Contact</span></div>
            <div class="space-y-3 p-4" :style="{ background: vars['--st-navy'] }">
              <p class="text-lg font-semibold text-white">Building Kenya, one project at a time</p>
              <span class="inline-block px-4 py-2 text-xs font-semibold" :style="{ background: form.buttonBg, color: form.buttonText, borderRadius: `${form.buttonRadius}px` }">Get a Quote</span>
              <span class="ml-2 inline-block px-4 py-2 text-xs font-semibold" :style="{ background: valid(form.buttonHover) ? form.buttonHover : mix(form.buttonBg || '#05A7E8', '#000000', 0.14), color: form.buttonText, borderRadius: `${form.buttonRadius}px` }">On hover</span>
            </div>
            <div class="space-y-2 p-4" :style="{ background: form.light }">
              <p class="text-base font-semibold" :style="{ color: vars['--color-foreground'] }">About the project</p>
              <p :style="{ color: vars['--color-foreground'] }">Body text on the page background, with <a class="font-semibold underline" :style="{ color: vars['--color-primary'] }">a link</a>.</p>
              <p class="text-2xl font-semibold" :style="{ color: vars['--color-primary'] }">17 <span class="text-xs font-normal" :style="{ color: vars['--color-foreground'] }">projects</span></p>
            </div>
          </div>
        </section>
        <section class="panel space-y-2">
          <h2>Readability</h2>
          <ul class="space-y-1.5 text-sm">
            <li v-for="c in checks" :key="c.label" class="flex items-center justify-between gap-3">
              <span>{{ c.label }}</span>
              <span class="badge" :class="c.level === 'good' ? 'bg-green-100 text-green-800' : c.level === 'large' ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-800'">{{ c.ratio }}:1 {{ c.level === 'good' ? 'Pass' : c.level === 'large' ? 'Large text only' : 'Too low' }}</span>
            </li>
          </ul>
          <p class="text-xs text-ink-soft">4.5:1 or more is easy to read for everyone (WCAG AA). White on the brand blue #05A7E8 is about 2.7:1: fine for logos, but hard to read on buttons in sunlight.</p>
          <div v-if="checks[0] && checks[0].level !== 'good'" class="flex flex-wrap gap-2">
            <button type="button" class="btn-line" @click="fixButtonText">Use the most readable text colour</button>
            <button type="button" class="btn-line" @click="darkerButton">Darken the button just enough</button>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>
