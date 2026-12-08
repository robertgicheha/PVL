<template>
  <div class="admin-ui min-h-screen lg:grid" :class="[theme === 'dark' && 'admin-dark', collapsed ? 'lg:grid-cols-[5rem_minmax(0,1fr)]' : 'lg:grid-cols-[16rem_minmax(0,1fr)]']">
    <!-- ═══════════════ SIDEBAR ═══════════════ -->
    <div v-if="drawer" class="fixed inset-0 z-30 bg-black/40 lg:hidden" @click="drawer = false" />
    <aside class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[var(--adm-line)] bg-[var(--adm-surface)] transition-transform lg:sticky lg:top-0 lg:z-10 lg:h-screen lg:w-auto lg:translate-x-0" :class="drawer ? 'translate-x-0' : '-translate-x-full'">
      <div class="flex h-[4.25rem] shrink-0 items-center gap-2 px-4" :class="narrow ? 'justify-center' : 'justify-between'">
        <RouterLink v-if="!narrow" :to="home" class="flex items-center gap-2.5">
          <img src="/brand/favicon-192.png" alt="" width="32" height="32" class="size-8 rounded-lg bg-white object-contain">
          <span class="text-lg font-bold tracking-tight">Pawil</span>
        </RouterLink>
        <button type="button" class="icon-btn hidden lg:grid" :aria-label="collapsed ? 'Widen the menu' : 'Narrow the menu'" :aria-pressed="collapsed" @click="setCollapsed(!collapsed)"><Icon name="panel" class="size-5" :class="collapsed && 'rotate-180'" /></button>
        <button type="button" class="icon-btn lg:hidden" aria-label="Close the menu" @click="drawer = false"><Icon name="close" class="size-5" /></button>
      </div>

      <nav ref="menuBox" aria-label="Dashboard" class="grow overflow-y-auto px-3 pb-4">
        <div v-for="(segment, s) in nav" :key="segment.title" role="group" :aria-label="segment.title">
          <p v-if="!narrow" class="px-3 pt-4 pb-1.5 text-[0.65rem] font-bold tracking-[0.14em] text-ink-soft uppercase" :class="s === 0 && '!pt-1'">{{ segment.title }}</p>
          <hr v-else-if="s" class="mx-2 my-2 border-[var(--adm-line)]">
          <ul class="space-y-0.5">
            <li v-for="item in segment.items" :key="item.label">
              <RouterLink v-if="!item.children" :to="item.to" class="nav-item" :class="[isActive(item) && 'is-active', narrow && 'relative justify-center']" :title="narrow ? item.label : undefined">
                <Icon :name="item.icon" class="size-5 shrink-0" />
                <span :class="narrow ? 'sr-only' : 'grow'">{{ item.label }}</span>
                <span v-if="item.badge" class="nav-badge" :class="narrow && 'absolute top-0.5 right-0.5'">{{ short(item.badge) }}</span>
              </RouterLink>
              <template v-else>
                <button type="button" class="nav-item" :class="[hasActive(item) && (isOpen(item) && !narrow ? 'has-active' : 'is-active'), narrow && 'relative justify-center']" :aria-expanded="!narrow && isOpen(item)" :title="narrow ? item.label : undefined" @click="toggleGroup(item.label)">
                  <Icon :name="item.icon" class="size-5 shrink-0" />
                  <span :class="narrow ? 'sr-only' : 'grow'">{{ item.label }}</span>
                  <span v-if="groupBadge(item) && (narrow || !isOpen(item))" class="nav-badge" :class="narrow && 'absolute top-0.5 right-0.5'">{{ short(groupBadge(item)) }}</span>
                  <Icon v-if="!narrow" name="chevron" class="size-4 transition-transform" :class="isOpen(item) && 'rotate-180'" />
                </button>
                <ul v-if="isOpen(item) && !narrow" class="my-0.5 ml-[1.35rem] space-y-0.5 border-l border-[var(--adm-line)] pl-3">
                  <li v-for="child in item.children" :key="child.to">
                    <RouterLink :to="child.to" class="nav-child" :class="isActive(child) && 'is-active'" :aria-current="isActive(child) ? 'page' : undefined">
                      <span class="grow">{{ child.label }}</span><span v-if="child.badge" class="nav-badge">{{ short(child.badge) }}</span>
                    </RouterLink>
                  </li>
                </ul>
              </template>
            </li>
          </ul>
        </div>
      </nav>

      <!-- Sidebar footer: website link and theme -->
      <div class="shrink-0 space-y-2 border-t border-[var(--adm-line)] p-3">
        <a href="/" target="_blank" class="nav-item border border-[var(--adm-line)]" :class="narrow && 'justify-center'" title="View website">
          <Icon name="external" class="size-5 shrink-0" /><span :class="narrow ? 'sr-only' : 'grow'">View website</span>
        </a>
        <button v-if="narrow" type="button" class="icon-btn mx-auto border border-[var(--adm-line)]" :aria-label="theme === 'dark' ? 'Switch to light' : 'Switch to dark'" @click="setTheme(theme === 'dark' ? 'light' : 'dark')"><Icon :name="theme === 'dark' ? 'moon' : 'sun'" class="size-5" /></button>
        <label v-else class="flex items-center gap-2 rounded-xl border border-[var(--adm-line)] px-3">
          <Icon :name="theme === 'dark' ? 'moon' : 'sun'" class="size-5 shrink-0 text-ink-soft" />
          <span class="sr-only">Theme</span>
          <select class="min-h-11 w-full bg-transparent text-sm font-medium outline-none" :value="theme" @change="setTheme($event.target.value)">
            <option value="light" class="text-black">Light</option>
            <option value="dark" class="text-black">Dark</option>
          </select>
        </label>
      </div>
    </aside>

    <div class="flex min-w-0 flex-col">
      <!-- ═══════════════ TOP BAR ═══════════════ -->
      <header class="sticky top-0 z-20 flex h-[4.25rem] items-center gap-2 border-b border-[var(--adm-line)] bg-[var(--adm-surface)] px-3 sm:gap-3 sm:px-6">
        <button type="button" class="icon-btn lg:hidden" aria-label="Open the menu" @click="drawer = true"><Icon name="menu" class="size-5" /></button>

        <!-- Search -->
        <form class="relative min-w-0 grow sm:max-w-sm" role="search" data-menu="search" @submit.prevent="searchGo">
          <Icon name="search" class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
          <input ref="searchBox" v-model="term" type="search" aria-label="Search the dashboard" placeholder="Search…" class="input !min-h-10 !pr-14 !pl-9" @focus="menu = 'search'">
          <kbd class="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded-md border border-[var(--adm-line)] px-1.5 text-[0.65rem] font-semibold text-ink-soft sm:block">Ctrl K</kbd>
          <div v-if="menu === 'search' && term.trim()" class="dropdown right-0 left-0">
            <RouterLink v-for="hit in hits" :key="hit.to" :to="hit.to" class="dropdown-item" @click="closeSearch"><Icon name="arrow" class="size-4 text-ink-soft" />{{ hit.label }}</RouterLink>
            <button v-if="can('sales', 'editor')" type="submit" class="dropdown-item"><Icon name="inbox" class="size-4 text-ink-soft" />Search enquiries for “{{ term.trim() }}”</button>
            <p v-else-if="!hits.length" class="px-3 py-2 text-sm text-ink-soft">No screen matches.</p>
          </div>
        </form>
        <div class="grow max-sm:hidden" />

        <!-- Period (used by the dashboard figures) -->
        <label v-if="route.path === '/admin' || route.path === '/editor'" class="hidden items-center gap-2 rounded-xl border border-[var(--adm-line)] px-3 md:flex">
          <Icon name="calendar" class="size-4 text-ink-soft" />
          <span class="sr-only">Period</span>
          <select v-model.number="range" class="min-h-10 bg-transparent text-sm font-medium outline-none">
            <option v-for="[value, label] in ranges" :key="value" :value="value" class="text-black">{{ label }}</option>
          </select>
        </label>

        <!-- Alerts -->
        <!-- Notifications: the newest, read or unread, with mark all read / unread. A click opens the notification. -->
        <div class="relative" data-menu="alerts">
          <button type="button" class="icon-btn" :aria-label="`Notifications: ${notes.unread} unread`" :aria-expanded="menu === 'alerts'" @click="toggle('alerts')"><Icon name="bell" class="size-5" /><span v-if="notes.unread" class="count">{{ notes.unread > 99 ? '99+' : notes.unread }}</span></button>
          <div v-if="menu === 'alerts'" class="dropdown right-0 w-[min(24rem,calc(100vw-1.5rem))] !p-0">
            <div class="flex items-center justify-between gap-2 border-b border-[var(--adm-line)] px-3 py-2.5">
              <p class="text-sm font-semibold">Notifications <span v-if="notes.unread" class="ml-1 rounded-full bg-[var(--adm-accent)] px-1.5 py-0.5 text-[0.65rem] text-white">{{ notes.unread }} new</span></p>
              <span class="flex gap-1">
                <button type="button" class="rounded-md px-2 py-1 text-[0.7rem] font-semibold text-[var(--adm-accent)] hover:bg-[var(--adm-soft)] disabled:opacity-40" :disabled="!notes.unread" @click="markAll(true)">Mark all read</button>
                <button type="button" class="rounded-md px-2 py-1 text-[0.7rem] font-semibold text-ink-soft hover:bg-[var(--adm-soft)] disabled:opacity-40" :disabled="!notes.items.length" @click="markAll(false)">Mark all unread</button>
              </span>
            </div>
            <div v-if="can('sales', 'editor') && alertCount" class="flex gap-2 border-b border-[var(--adm-line)] px-3 py-2 text-xs">
              <RouterLink :to="{ path: '/admin/leads', query: { stage: 'new' } }" class="rounded-md bg-[var(--adm-soft)] px-2 py-1" @click="menu = ''">New enquiries <strong>{{ alerts.fresh }}</strong></RouterLink>
              <RouterLink to="/admin/leads" class="rounded-md bg-[var(--adm-soft)] px-2 py-1" @click="menu = ''">Follow-ups due <strong>{{ alerts.overdue }}</strong></RouterLink>
            </div>
            <ul class="max-h-[60vh] overflow-y-auto">
              <li v-for="item in notes.items" :key="item.id" class="group relative flex items-start gap-2.5 border-b border-[var(--adm-line)] px-3 py-2.5 last:border-b-0" :class="!item.read && 'bg-[var(--adm-active)]/60'">
                <span class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--adm-soft)] text-[var(--adm-accent)]"><Icon :name="item.icon" class="size-4" /></span>
                <RouterLink :to="`/admin/notifications/${item.id}`" class="min-w-0 grow" @click="menu = ''">
                  <span class="block text-[0.8rem] leading-snug" :class="item.read ? 'text-ink-soft' : 'font-semibold'">{{ item.title }}</span>
                  <span v-if="item.body" class="mt-0.5 block text-[0.7rem] text-ink-soft line-clamp-1">{{ item.body }}</span>
                  <span class="mt-0.5 block text-[0.65rem] text-ink-soft">{{ item.label }} · {{ timeAgo(item.created_at) }}</span>
                </RouterLink>
                <button type="button" class="mt-1 grid size-6 shrink-0 place-items-center rounded-full hover:bg-[var(--adm-soft)]" :aria-label="item.read ? 'Mark as unread' : 'Mark as read'" :title="item.read ? 'Mark as unread' : 'Mark as read'" @click="markRead(item.id, !item.read)">
                  <span class="size-2.5 rounded-full" :class="item.read ? 'border border-[var(--adm-line)]' : 'bg-[var(--adm-accent)]'"></span>
                </button>
              </li>
              <li v-if="!notes.items.length" class="px-3 py-8 text-center text-sm text-ink-soft">No notifications yet.</li>
            </ul>
            <RouterLink to="/admin/notifications" class="block border-t border-[var(--adm-line)] px-3 py-2.5 text-center text-xs font-semibold text-[var(--adm-accent)] hover:bg-[var(--adm-soft)]" @click="menu = ''">See all notifications</RouterLink>
          </div>
        </div>
        <RouterLink v-if="can('sales', 'editor')" to="/admin/conversations" class="icon-btn" :aria-label="`Messages: ${unread} unread`"><Icon name="message" class="size-5" /><span v-if="unread" class="count !bg-violet-600">{{ unread }}</span></RouterLink>

        <!-- Account -->
        <div class="relative border-l border-[var(--adm-line)] pl-2 sm:pl-3" data-menu="user">
          <button type="button" class="flex items-center gap-2.5 rounded-xl p-1" :aria-expanded="menu === 'user'" @click="toggle('user')">
            <img v-if="avatar" :src="avatar" alt="" class="size-9 rounded-full object-cover">
            <span v-else class="grid size-9 place-items-center rounded-full bg-gradient-to-br from-[#047cac] to-[#024864] text-xs font-bold text-white">{{ initials }}</span>
            <span class="hidden text-left leading-tight md:block"><span class="block text-sm font-semibold">{{ user?.name }}</span><span class="block text-xs text-ink-soft capitalize">{{ user?.role }}</span></span>
            <Icon name="chevron" class="size-4 text-ink-soft" />
          </button>
          <div v-if="menu === 'user'" class="dropdown right-0 w-52">
            <RouterLink to="/admin/account" class="dropdown-item" @click="menu = ''"><Icon name="user" class="size-4 text-ink-soft" />My profile</RouterLink>
            <a href="/" target="_blank" class="dropdown-item"><Icon name="external" class="size-4 text-ink-soft" />View website</a>
            <button type="button" class="dropdown-item" @click="signOut"><Icon name="logout" class="size-4 text-ink-soft" />Sign out</button>
          </div>
        </div>
      </header>

      <!-- ═══════════════ PAGE ═══════════════ -->
      <main class="min-w-0 grow p-4 sm:p-6 lg:p-7"><slot /></main>
    </div>
  </div>
</template>

<script setup>
import { markAll, markRead, timeAgo, useAlerts } from '../composables/useAlerts.js';

const user = useAdminUser();
const route = useRoute();
const schema = ref({});
watch(user, async (value) => {
  if (value) schema.value = await adminFetch('/api/admin/schema').catch(() => ({}));
}, { immediate: true });
// Editors have their own home address, /editor; it shows the same overview.
const home = computed(() => (user.value?.role === 'editor' ? '/editor' : '/admin'));
const can = (...roles) => Boolean(user.value) && (user.value.role === 'admin' || roles.includes(user.value.role));
const initials = computed(() => String(user.value?.name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join(''));

// The photo shown beside the name; the profile page updates it.
const avatar = useState('admin-avatar', () => '');
watch(() => user.value?.id, async (id) => {
  if (id) avatar.value = (await adminFetch('/api/admin/profile').catch(() => null))?.user?.avatar || '';
}, { immediate: true });

// ── Theme and menu width, remembered in this browser ──
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } };
const theme = ref(read('pv_admin_theme') === 'dark' ? 'dark' : 'light');
const setTheme = (value) => { theme.value = value; keep('pv_admin_theme', value); };
const collapsed = ref(read('pv_admin_menu') === 'narrow');
const setCollapsed = (value) => { collapsed.value = value; keep('pv_admin_menu', value ? 'narrow' : 'wide'); };
const drawer = ref(false);
const wide = ref(true); // true on large screens, where the menu may be narrowed
const narrow = computed(() => collapsed.value && wide.value);

// ── Badges ──
const { alerts: notes } = useAlerts(); // dashboard notifications (bell, sidebar, toasts)
const unread = ref(0);
const alerts = reactive({ fresh: 0, overdue: 0 });
const short = (n) => (n > 99 ? '99+' : n);

// ── Menu: segments, then links or groups of links. Add or move screens here. ──
// A link: [label, address, allowed]. Content types show only when the signed-in person may edit them.
const link = (label, to, allowed = true, extra = {}) => ({ label, to, allowed, ...extra });
const content = (key, label) => link(label, `/admin/content/${key}`, Boolean(schema.value[key]), { key });
const top = (label, icon, to, allowed = true, extra = {}) => link(label, to, allowed, { icon, ...extra });
const group = (label, icon, children) => ({ label, icon, children: children.filter((c) => c.allowed) });
const nav = computed(() => {
  const segments = [
    { title: 'Dashboard', items: [
      top('Overview', 'grid', home.value, true, { exact: true }),
      top('Notifications', 'bell', '/admin/notifications', true, { badge: notes.unread }),
      group('Insights', 'chart', [
        link('Website metrics', '/admin/metrics', can('sales', 'editor')), link('Analytics', '/admin/analytics'), link('Monthly report', '/admin/report', can('sales', 'editor')), link('AI search (GEO)', '/admin/geo', can('editor')),
      ]),
    ] },
    { title: 'CMS', items: [
      group('Pages', 'file', [
        content('pages', 'All pages'), link('Page builder', '/admin/page-builder', can('editor')), link('Home page', '/admin/home-page', can('editor')),
        link('Page banners', '/admin/banners', can('editor')), link('Menus and branding', '/admin/menus', can('editor')), content('redirects', '301 redirects'),
      ]),
      group('Services & projects', 'building', [
        content('services', 'Services'), content('projects', 'Projects'), link('Post a project', '/admin/content/projects/new', can('editor')), content('industries', 'Industries'), content('locations', 'Locations'),
      ]),
      group('Blog', 'pencil', [
        content('posts', 'Blog posts'), link('Post a blog', '/admin/content/posts/new', can('editor')), content('comments', 'Blog comments'),
        link('Bulk blog schedule', '/admin/blog-bulk', can('editor')), link('Blog scheduler', '/admin/blog-scheduler', can('editor')),
      ]),
      group('Content blocks', 'star', [
        content('highlights', 'Cards and blocks'), content('testimonials', 'Testimonials'), content('faqs', 'FAQs'),
        content('clients', 'Client logos'), content('certifications', 'Certifications'), content('team', 'Team and authors'), content('downloads', 'Downloads'),
      ]),
      top('File manager', 'image', '/admin/media', can('editor')),
    ] },
    { title: 'CRM & Marketing', items: [
      top('Enquiries', 'inbox', '/admin/leads', can('sales', 'editor'), { badge: alerts.fresh }),
      top('Bookings', 'calendar', '/admin/bookings', can('sales', 'editor')),
      top('Contacts', 'users', '/admin/contacts', can('sales', 'editor')),
      top('Messages', 'message', '/admin/conversations', can('sales', 'editor'), { badge: unread.value }),
      group('Marketing', 'megaphone', [
        link('Marketing overview', '/admin/marketing', can('sales', 'editor'), { exact: true }), link('Campaigns', '/admin/campaigns', can('sales', 'editor')),
        link('Automations', '/admin/automations', can('sales', 'editor')), content('templates', 'Templates'),
        link('Newsletter sign-ups', '/admin/subscribers', can('sales', 'editor')),
        link('Cookie consent & audience', '/admin/consent', can('sales', 'editor')),
      ]),
    ] },
    // Settings and Users & system are the admin's only: editors and sales staff see just their own profile here.
    { title: can() ? 'Settings' : 'Account', items: [
      group('Website settings', 'cog', [
        link('Business and site', '/admin/settings', can(), { exact: true }), link('Brand colours', '/admin/settings/brand', can()), link('Metrics connections', '/admin/settings/metrics', can()), link('Email', '/admin/settings/email', can()),
        link('WhatsApp', '/admin/settings/whatsapp', can()), link('AI writing', '/admin/settings/ai', can()),
        link('Live chat', '/admin/settings/chat', can()), link('Environment (.env)', '/admin/settings/environment', can()),
      ]),
      group('Users & system', 'shield', [
        link('Users and roles', '/admin/users', can()), link('Security and backups', '/admin/security', can()), link('Server', '/admin/server', can()),
      ]),
      top('My profile', 'user', '/admin/account'),
    ] },
  ];
  // A content type added to the API later still appears, under CMS, without editing this file.
  const placed = new Set(segments.flatMap((s) => s.items.flatMap((i) => (i.children || [i]).map((c) => c.key))));
  const extra = Object.entries(schema.value).filter(([key]) => !placed.has(key)).map(([key, r]) => content(key, r.label));
  segments[1].items.push(group('More content', 'file', extra));
  return segments
    .map((s) => ({ ...s, items: s.items.filter((i) => (i.children ? i.children.length : i.allowed)) }))
    .filter((s) => s.items.length);
});

// "Post a blog" sits inside the list of posts, so the list does not light up for it.
const isActive = (item) => (item.exact ? route.path === item.to : route.path === item.to || (route.path.startsWith(`${item.to}/`) && !(item.to === '/admin/content/posts' && route.path === '/admin/content/posts/new')));
const hasActive = (item) => item.children.some(isActive);
const groupBadge = (item) => item.children.reduce((sum, c) => sum + (c.badge || 0), 0);

// Several groups can be open at once; the choice is remembered. The group holding the current page opens itself.
const saved = (() => { try { return JSON.parse(read('pv_admin_groups') || '[]'); } catch { return []; } })();
const openGroups = ref(Array.isArray(saved) ? saved : []);
const isOpen = (item) => openGroups.value.includes(item.label);
const setOpen = (list) => { openGroups.value = list; keep('pv_admin_groups', JSON.stringify(list)); };
function toggleGroup(label) {
  const open = openGroups.value.includes(label);
  if (narrow.value) { setCollapsed(false); if (!open) setOpen([...openGroups.value, label]); return; }
  setOpen(open ? openGroups.value.filter((l) => l !== label) : [...openGroups.value, label]);
}
const currentGroup = computed(() => nav.value.flatMap((s) => s.items).find((i) => i.children && hasActive(i))?.label);
watch([() => route.path, currentGroup], () => {
  if (currentGroup.value && !openGroups.value.includes(currentGroup.value)) setOpen([...openGroups.value, currentGroup.value]);
}, { immediate: true });

// Keeps the current page's entry visible in a long menu.
const menuBox = ref(null);
async function revealCurrent() {
  await nextTick();
  const box = menuBox.value;
  const current = box?.querySelector('.is-active');
  if (!current) return;
  const area = box.getBoundingClientRect();
  const item = current.getBoundingClientRect();
  if (item.top < area.top || item.bottom > area.bottom) box.scrollTop += item.top - area.top - area.height / 2;
}
watch([() => route.path, currentGroup], revealCurrent);
onMounted(revealCurrent);

// ── Top bar ──
const menu = ref('');
const toggle = (name) => { menu.value = menu.value === name ? '' : name; };
const range = useState('admin-range', () => 30);
const ranges = [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 12 months']];
const alertCount = computed(() => alerts.fresh + alerts.overdue);
async function refreshCounts() {
  if (can('sales', 'editor')) unread.value = (await adminFetch('/api/admin/marketing/overview').catch(() => null))?.conversations?.unread || 0;
  if (!can('sales', 'editor')) return;
  const data = await adminFetch('/api/admin/overview').catch(() => null);
  alerts.fresh = Number(data?.stages?.find((s) => s.stage === 'new')?.total || 0);
  alerts.overdue = Number(data?.overdue || 0);
}
watch(() => [user.value, route.path], refreshCounts, { immediate: true });
watch(() => route.fullPath, () => { drawer.value = false; menu.value = ''; });

const term = ref('');
const searchBox = ref(null);
// Search results name the way to a screen, such as "Website settings › Email".
const screens = computed(() => nav.value.flatMap((segment) => segment.items.flatMap((item) => (item.children
  ? item.children.map((c) => ({ ...c, label: `${item.label} › ${c.label}`, words: `${segment.title} ${item.label} ${c.label}` }))
  : [{ ...item, words: `${segment.title} ${item.label}` }]))));
const hits = computed(() => screens.value.filter((s) => s.words.toLowerCase().includes(term.value.trim().toLowerCase())).slice(0, 8));
function closeSearch() { term.value = ''; menu.value = ''; searchBox.value?.blur(); }
function searchGo() {
  const q = term.value.trim();
  if (!q) return;
  const target = can('sales', 'editor') ? { path: '/admin/leads', query: { q } } : hits.value[0]?.to;
  closeSearch();
  if (target) navigateTo(target);
}

function onKey(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchBox.value?.focus(); }
  if (event.key === 'Escape') { menu.value = ''; drawer.value = false; }
}
function onClick(event) {
  if (menu.value && !event.target.closest?.(`[data-menu="${menu.value}"]`)) menu.value = '';
}
let media;
const onMedia = () => { wide.value = media.matches; };
onMounted(() => {
  media = window.matchMedia('(min-width: 64rem)');
  onMedia();
  media.addEventListener('change', onMedia);
  document.addEventListener('keydown', onKey);
  document.addEventListener('click', onClick);
});
onBeforeUnmount(() => {
  media?.removeEventListener('change', onMedia);
  document.removeEventListener('keydown', onKey);
  document.removeEventListener('click', onClick);
});

// Optional: show the Tawk.to chat widget inside the dashboard so staff can answer chats here.
onMounted(async () => {
  if (!user.value || user.value.role !== 'admin') return;
  const rt = await adminFetch('/api/admin/settings/runtime').catch(() => null);
  const id = rt?.chat?.tawkId;
  if (rt?.chat?.tawkAdminWidget && id && !document.getElementById('tawk-admin')) {
    window.Tawk_API = window.Tawk_API || {};
    const script = document.createElement('script');
    script.id = 'tawk-admin';
    script.async = true;
    script.src = `https://embed.tawk.to/${id.includes('/') ? id : `${id}/default`}`;
    document.head.appendChild(script);
  }
});

async function signOut() {
  await adminFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
  user.value = null;
  await navigateTo('/pvl');
}
useSeoMeta({ title: 'Dashboard | Pawil Ventures', robots: 'noindex, nofollow' });
</script>
