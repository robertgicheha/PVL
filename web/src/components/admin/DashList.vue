<script setup>
// A dashboard list shown as small cards (4×4 to 8×8) or, when a table is given in the default slot, as that table.
//   card(row) returns { title, sub, meta: [text], status, image, icon, to, open }
//   #actions="{ row }" adds buttons or a field to the foot of each card.
import { useDensity } from '../../composables/useGrid.js';

const props = defineProps({
  items: { type: Array, default: () => [] },
  card: { type: Function, required: true },
  name: { type: String, required: true },
  pictures: Boolean,
  empty: { type: String, default: 'Nothing here yet.' },
});
const slots = useSlots();
const { density } = useDensity();

const KEY = computed(() => `pv_admin_view_${props.name}`);
const chosen = ref((() => { try { return localStorage.getItem(`pv_admin_view_${props.name}`); } catch { return null; } })());
const view = computed(() => (!slots.default ? 'cards' : chosen.value || 'cards'));
function setView(value) { chosen.value = value; try { localStorage.setItem(KEY.value, value); } catch { /* storage blocked */ } }

const page = ref(1);
const size = computed(() => density.value * density.value);
const pages = computed(() => Math.max(1, Math.ceil((props.items?.length || 0) / size.value)));
watch([size, () => props.items?.length], () => { page.value = Math.min(page.value, pages.value); });
const shown = computed(() => (props.items || []).slice((page.value - 1) * size.value, page.value * size.value).map((row) => ({ row, ...props.card(row) })));
const good = ['published', 'active', 'subscribed', 'confirmed', 'done', 'won', 'sent', 'on'];
const bad = ['lost', 'cancelled', 'failed', 'disabled', 'unsubscribed', 'bounced'];
const tone = (status) => (good.includes(String(status).toLowerCase()) ? 'is-good' : bad.includes(String(status).toLowerCase()) ? 'is-bad' : 'is-wait');
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-ink-soft">{{ items?.length || 0 }} {{ items?.length === 1 ? 'item' : 'items' }}</p>
      <div class="flex flex-wrap gap-2">
        <DensityPicker v-if="view === 'cards'" />
        <div v-if="$slots.default" class="segmented" role="group" aria-label="View">
          <button type="button" :class="view === 'cards' && 'is-on'" :aria-pressed="view === 'cards'" @click="setView('cards')"><Icon name="grid" class="size-3.5" />Cards</button>
          <button type="button" :class="view === 'table' && 'is-on'" :aria-pressed="view === 'table'" @click="setView('table')"><Icon name="list" class="size-3.5" />Table</button>
        </div>
      </div>
    </div>

    <template v-if="view === 'cards'">
      <ul v-if="shown.length" class="dash-grid" :data-cols="density">
        <li v-for="(c, i) in shown" :key="c.row.id || i" class="mini-card">
          <component :is="c.to ? 'RouterLink' : c.open ? 'button' : 'div'" :to="c.to" :type="c.open && !c.to ? 'button' : undefined" class="flex w-full min-w-0 grow flex-col text-left" @click="c.open && c.open()">
            <span v-if="pictures" class="mini-shot">
              <img v-if="c.image" :src="c.image.replace('-1280.webp', '-640.webp')" alt="" loading="lazy" class="size-full object-cover">
              <Icon v-else :name="c.icon || 'image'" class="size-5" />
            </span>
            <span class="block p-2.5">
              <span class="flex items-start gap-2">
                <span v-if="!pictures && c.icon" class="mini-icon"><Icon :name="c.icon" class="size-3.5" /></span>
                <span class="min-w-0">
                  <span class="line-clamp-2 block text-xs leading-snug" :title="c.title">{{ c.title }}</span>
                  <span v-if="c.sub" class="mt-0.5 block truncate text-[11px] text-ink-soft" :title="c.sub">{{ c.sub }}</span>
                </span>
              </span>
              <span v-for="line in c.meta || []" :key="line" class="mt-0.5 block truncate text-[11px] text-ink-soft">{{ line }}</span>
              <span v-if="c.status" class="mini-status" :class="tone(c.status)">{{ c.status }}</span>
            </span>
          </component>
          <div v-if="$slots.actions" class="mini-actions"><slot name="actions" :row="c.row" /></div>
        </li>
      </ul>
      <p v-else class="panel text-center text-sm text-ink-soft">{{ empty }}</p>
      <div v-if="pages > 1" class="flex items-center justify-center gap-2 text-xs">
        <button type="button" class="icon-btn !size-9 border border-[var(--adm-line)]" :disabled="page <= 1" aria-label="Previous page" @click="page--"><Icon name="left" class="size-4" /></button>
        <span>Page {{ page }} of {{ pages }}</span>
        <button type="button" class="icon-btn !size-9 border border-[var(--adm-line)]" :disabled="page >= pages" aria-label="Next page" @click="page++"><Icon name="right" class="size-4" /></button>
      </div>
    </template>
    <slot v-else />
  </div>
</template>
