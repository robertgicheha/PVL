<script setup>
// Dashboard › Notifications: everything the dashboard has told you about, with filters, read / unread, and delete.
// Each person has their own list. The bell in the header shows the newest; a click on one opens its details.
import { markAll, setUnread, syncItem, timeAgo, useAlerts } from '../../../composables/useAlerts.js';

const { alerts: notes, refresh } = useAlerts();
const route = useRoute();
const router = useRouter();
const groups = [['', 'All'], ['security', 'Security'], ['users', 'Users'], ['content', 'Content'], ['blog', 'Blog'], ['crm', 'Enquiries & bookings'], ['system', 'System']];
const filters = reactive({ status: String(route.query.status || ''), group: String(route.query.group || ''), q: String(route.query.q || ''), page: Number(route.query.page) || 1 });
const list = ref(null);
const error = ref('');
const picked = ref([]);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
    list.value = await adminFetch(`/api/admin/alerts?${query}`);
    setUnread(list.value.unread);
    picked.value = picked.value.filter((id) => list.value.items.some((i) => i.id === id));
    error.value = '';
  } catch (e) { error.value = errorText(e); } finally { loading.value = false; }
}
let searchTimer;
watch(() => [filters.status, filters.group, filters.page], () => { router.replace({ query: Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== 1)) }); load(); });
watch(() => filters.q, () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { filters.page = 1; load(); }, 350); });
// New notifications arriving while the page is open appear at the top.
watch(() => notes.latest, (now, before) => { if (before && now > before && filters.page === 1) load(); });
onMounted(load);

const allPicked = computed(() => Boolean(list.value?.items.length) && list.value.items.every((i) => picked.value.includes(i.id)));
const pickAll = () => { picked.value = allPicked.value ? [] : list.value.items.map((i) => i.id); };

async function bulk(body) {
  const { unread } = await adminFetch('/api/admin/alerts/bulk', { method: 'POST', body: { ids: picked.value, ...body }, silent: true });
  setUnread(unread);
  if (!body.remove) picked.value.forEach((id) => syncItem(id, body.read !== false));
  if (body.remove) picked.value = [];
  await load(); refresh();
}
async function toggleRead(item) {
  await adminFetch(`/api/admin/alerts/${item.id}/read`, { method: 'POST', body: { read: !item.read }, silent: true }).then(({ unread }) => setUnread(unread));
  item.read = !item.read; syncItem(item.id, item.read);
}
async function all(read) { await markAll(read); await load(); }
async function removeOne(item) {
  await adminFetch(`/api/admin/alerts/${item.id}`, { method: 'DELETE', silent: true }).then(({ unread }) => setUnread(unread));
  await load(); refresh();
}
const day = (value) => new Date(value).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Notifications</template>
      <template #about>Sign-ins, password changes, new users, content and blog changes, scheduled and published posts, enquiries, bookings and settings. New ones also pop up for 5 seconds.</template>
      <button type="button" class="btn btn-line" :disabled="!notes.unread" @click="all(true)">Mark all read</button>
      <button type="button" class="btn btn-line" @click="all(false)">Mark all unread</button>
    </DashHero>
    <ToastOn type="error" :text="error" />

    <section class="panel space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex rounded-lg bg-[var(--adm-soft)] p-1 text-xs font-semibold" role="group" aria-label="Show">
          <button v-for="[value, label] in [['', 'All'], ['unread', `Unread (${notes.unread})`], ['read', 'Read']]" :key="value" type="button" class="rounded-md px-3 py-1.5" :class="filters.status === value ? 'bg-[var(--adm-surface)] shadow-sm' : 'text-ink-soft'" :aria-pressed="filters.status === value" @click="filters.status = value; filters.page = 1">{{ label }}</button>
        </div>
        <label class="sr-only" for="note-group">Kind</label>
        <select id="note-group" v-model="filters.group" class="input !min-h-9 !w-auto py-1 text-xs" @change="filters.page = 1">
          <option v-for="[value, label] in groups" :key="value" :value="value">{{ label }}</option>
        </select>
        <label class="relative grow basis-48">
          <span class="sr-only">Search notifications</span>
          <Icon name="search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          <input v-model="filters.q" type="search" class="input !min-h-9 w-full py-1 pl-9 text-sm" placeholder="Search by title, text or person" />
        </label>
      </div>

      <div v-if="picked.length" class="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--adm-active)] px-3 py-2 text-xs">
        <strong>{{ picked.length }} selected</strong>
        <button type="button" class="btn btn-line !min-h-8 !px-3 !py-1 text-xs" @click="bulk({ read: true })">Mark read</button>
        <button type="button" class="btn btn-line !min-h-8 !px-3 !py-1 text-xs" @click="bulk({ read: false })">Mark unread</button>
        <button type="button" class="btn btn-line !min-h-8 !px-3 !py-1 text-xs !text-red-600" @click="bulk({ remove: true })">Delete</button>
        <button type="button" class="ml-auto text-ink-soft hover:underline" @click="picked = []">Clear</button>
      </div>

      <div v-if="list?.items.length" class="divide-y divide-[var(--adm-line)] rounded-xl border border-[var(--adm-line)]">
        <label class="flex items-center gap-3 bg-[var(--adm-soft)] px-3 py-2 text-xs text-ink-soft">
          <input type="checkbox" :checked="allPicked" @change="pickAll" /> Select all on this page
          <span class="ml-auto">{{ list.total }} notification{{ list.total === 1 ? '' : 's' }}</span>
        </label>
        <article v-for="item in list.items" :key="item.id" class="flex items-start gap-3 px-3 py-3" :class="!item.read && 'bg-[var(--adm-active)]/50'">
          <input v-model="picked" type="checkbox" :value="item.id" class="mt-2.5" :aria-label="`Select: ${item.title}`" />
          <span class="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--adm-soft)] text-[var(--adm-accent)]"><Icon :name="item.icon" class="size-4" /></span>
          <RouterLink :to="`/admin/notifications/${item.id}`" class="min-w-0 grow">
            <span class="flex flex-wrap items-center gap-x-2">
              <span v-if="!item.read" class="size-2 rounded-full bg-[var(--adm-accent)]" aria-label="Unread"></span>
              <span class="text-sm hover:underline" :class="item.read ? '' : 'font-semibold'">{{ item.title }}</span>
            </span>
            <span v-if="item.body" class="mt-0.5 block text-xs text-ink-soft line-clamp-2">{{ item.body }}</span>
            <span class="mt-1 flex flex-wrap gap-x-3 text-[0.7rem] text-ink-soft">
              <span class="rounded bg-[var(--adm-soft)] px-1.5">{{ item.label }}</span>
              <time :datetime="item.created_at" :title="day(item.created_at)">{{ timeAgo(item.created_at) }}</time>
              <span v-if="item.actor">by {{ item.actor }}</span>
            </span>
          </RouterLink>
          <span class="flex shrink-0 gap-1">
            <button type="button" class="icon-btn !size-8" :aria-label="item.read ? 'Mark as unread' : 'Mark as read'" :title="item.read ? 'Mark as unread' : 'Mark as read'" @click="toggleRead(item)"><Icon :name="item.read ? 'mail' : 'check'" class="size-4" /></button>
            <button type="button" class="icon-btn !size-8" aria-label="Delete" title="Delete" @click="removeOne(item)"><Icon name="close" class="size-4" /></button>
          </span>
        </article>
      </div>
      <p v-else-if="list" class="py-10 text-center text-sm text-ink-soft">{{ filters.status || filters.group || filters.q ? 'No notifications match these filters.' : 'No notifications yet. They appear here as things happen on the website and the dashboard.' }}</p>
      <p v-else class="py-10 text-center text-sm text-ink-soft" role="status">Loading…</p>

      <nav v-if="list && list.pages > 1" class="flex items-center justify-center gap-3 text-sm" aria-label="Pages">
        <button type="button" class="btn btn-line !min-h-9" :disabled="filters.page <= 1" @click="filters.page--">Newer</button>
        <span class="text-ink-soft">Page {{ list.page }} of {{ list.pages }}</span>
        <button type="button" class="btn btn-line !min-h-9" :disabled="filters.page >= list.pages" @click="filters.page++">Older</button>
      </nav>
    </section>
  </div>
</template>
