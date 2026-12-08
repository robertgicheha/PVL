<script setup>
// One notification in full: what happened, when, who did it, from where, and the details saved with it,
// with a button to the thing it is about. Opening it marks it read.
import { setUnread, syncItem, timeAgo } from '../../../composables/useAlerts.js';

const route = useRoute();
const router = useRouter();
const data = ref(null);
const error = ref('');
async function load() {
  try {
    data.value = await adminFetch(`/api/admin/alerts/${route.params.id}`);
    setUnread(data.value.unread);
    syncItem(data.value.item.id, true);
    error.value = '';
  } catch (e) { data.value = null; error.value = errorText(e); }
}
watch(() => route.params.id, load, { immediate: true });
const item = computed(() => data.value?.item);
const details = computed(() => Object.entries(item.value?.meta || {}).filter(([, v]) => v !== null && v !== undefined && v !== ''));
const when = (value) => new Date(value).toLocaleString('en-KE', { dateStyle: 'full', timeStyle: 'medium', timeZone: 'Africa/Nairobi' });
// The link may point at a page only admins see; editors get their own home instead of a redirect loop.
const openLabel = computed(() => {
  const link = item.value?.link || '';
  return link.includes('/leads') ? 'Open the enquiry' : link.includes('/content/posts/') ? 'Open the blog post' : link.includes('/content/') ? 'Open it' : link.includes('/security') ? 'Open Security' : link.includes('/users') ? 'Open Users' : link.includes('/blog-scheduler') ? 'Open the blog scheduler' : link.includes('/account') ? 'Open My profile' : link.includes('/settings') ? 'Open Settings' : 'Open';
});

async function markUnread() {
  const { unread } = await adminFetch(`/api/admin/alerts/${item.value.id}/read`, { method: 'POST', body: { read: false }, silent: true });
  setUnread(unread); syncItem(item.value.id, false);
  router.push('/admin/notifications');
}
async function remove() {
  const { unread } = await adminFetch(`/api/admin/alerts/${item.value.id}`, { method: 'DELETE', silent: true });
  setUnread(unread);
  router.push(data.value.older ? `/admin/notifications/${data.value.older}` : '/admin/notifications');
}
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #back><RouterLink to="/admin/notifications" class="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--adm-accent)] hover:underline"><Icon name="left" class="size-3.5" />All notifications</RouterLink></template>
      <template #title>{{ item?.title || 'Notification' }}</template>
      <template v-if="item" #about>{{ item.label }} · {{ timeAgo(item.created_at) }}</template>
      <template v-if="item">
        <RouterLink v-if="data.newer" :to="`/admin/notifications/${data.newer}`" class="btn btn-line" aria-label="Newer notification"><Icon name="left" class="size-4" />Newer</RouterLink>
        <RouterLink v-if="data.older" :to="`/admin/notifications/${data.older}`" class="btn btn-line" aria-label="Older notification">Older<Icon name="right" class="size-4" /></RouterLink>
      </template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <p v-if="error" class="panel text-sm">{{ error }} <RouterLink to="/admin/notifications" class="link">Back to notifications</RouterLink></p>

    <div v-if="item" class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section class="panel space-y-5">
        <div class="flex items-start gap-3">
          <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--adm-active)] text-[var(--adm-accent)]"><Icon :name="item.icon" class="size-5" /></span>
          <div class="min-w-0">
            <h2 class="!text-base">{{ item.title }}</h2>
            <p v-if="item.body" class="mt-2 whitespace-pre-line text-sm leading-relaxed">{{ item.body }}</p>
          </div>
        </div>
        <dl v-if="details.length" class="divide-y divide-[var(--adm-line)] rounded-xl border border-[var(--adm-line)] text-sm">
          <div v-for="[label, value] in details" :key="label" class="grid gap-1 px-4 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt class="text-ink-soft">{{ label }}</dt><dd class="break-words font-medium">{{ value }}</dd>
          </div>
        </dl>
        <div class="flex flex-wrap gap-2">
          <RouterLink v-if="item.link" :to="item.link" class="btn btn-brand">{{ openLabel }} <Icon name="arrow" class="size-4" /></RouterLink>
          <button type="button" class="btn btn-line" @click="markUnread">Mark as unread</button>
          <button type="button" class="btn btn-line !text-red-600" @click="remove">Delete</button>
        </div>
      </section>
      <aside class="panel text-sm">
        <h2 class="mb-3">About this notification</h2>
        <dl class="space-y-3">
          <div><dt class="text-xs text-ink-soft">When</dt><dd>{{ when(item.created_at) }}</dd></div>
          <div><dt class="text-xs text-ink-soft">Kind</dt><dd>{{ item.label }}</dd></div>
          <div v-if="item.actor"><dt class="text-xs text-ink-soft">Done by</dt><dd>{{ item.actor }}</dd></div>
          <div v-if="item.ip"><dt class="text-xs text-ink-soft">From IP address</dt><dd class="font-mono text-xs">{{ item.ip }}</dd></div>
          <div><dt class="text-xs text-ink-soft">Read</dt><dd>{{ item.read_at ? when(item.read_at) : 'Not yet' }}</dd></div>
        </dl>
      </aside>
    </div>
  </div>
</template>
