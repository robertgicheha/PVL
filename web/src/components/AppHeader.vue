<script setup>
// Main menu comes from Dashboard > Menus and branding. On phones and tablets it becomes a hamburger menu.
const { data: site } = await useSite();
const route = useRoute();
// Pages that open on the grey (navy) hero get the grey header too. '/:slug' is a project page.
const navyPages = ['/', '/about', '/why-choose-us', '/get-a-quote', '/projects', '/downloads'];
// Every page now uses the grey About-style hero, so the header is grey everywhere except the small utility pages.
const plainPages = ['/pvl', '/newsletter'];
const navy = computed(() => navyPages.includes(route.path) || !plainPages.some((p) => route.path.startsWith(p)));
const router = useRouter();
const open = ref(false);
const menu = ref(''); // desktop dropdown that is open
const pinned = ref(''); // dropdown opened by a click, so hover does not close it
const group = ref(''); // mobile accordion that is open
const { dark, toggle: toggleTheme } = useTheme();
const nav = computed(() => site.value.navigation);
const bar = computed(() => site.value.branding?.announcement);

const closeMenu = () => { menu.value = ''; pinned.value = ''; };
watch(() => route.fullPath, () => { open.value = false; closeMenu(); group.value = ''; });
watch(open, (isOpen) => { if (import.meta.client) document.documentElement.classList.toggle('overflow-hidden', isOpen); });
onBeforeUnmount(() => { if (import.meta.client) document.documentElement.classList.remove('overflow-hidden'); });
const toggle = (name) => {
  if (pinned.value === name) closeMenu();
  else { pinned.value = name; menu.value = name; }
};
const hover = (name) => {
  if (pinned.value || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  menu.value = name;
};
const leave = () => { if (!pinned.value) menu.value = ''; };
// Start loading a linked page's code as soon as the pointer or keyboard reaches the link, so clicking feels instant.
const warmed = new Set();
const warm = (to) => {
  if (typeof to !== 'string' || warmed.has(to)) return;
  warmed.add(to);
  const comp = router.resolve(to).matched.find((m) => typeof m.components?.default === 'function')?.components?.default;
  comp?.();
};
const children = (item) => (item.kind === 'services'
  ? [...site.value.services.map((s) => ({ label: s.title, to: `/services/${s.slug}` })), { label: 'All services', to: item.to || '/services', strong: true }]
  : item.children);
const hasMenu = (item) => item.kind === 'services' || (item.kind === 'menu' && item.children.length);
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-line bg-white" :class="navy && 'header-navy'" @keydown.esc="open = false; closeMenu()">
    <div v-if="bar?.enabled && bar.text" class="bg-night px-4 py-2 text-center text-xs text-white sm:text-sm">
      {{ bar.text }} <RouterLink v-if="bar.link" :to="bar.link" class="ml-1 font-bold text-brand-300 underline" @pointerenter="warm(bar.link)" @focus="warm(bar.link)">{{ bar.label || 'Learn more' }}</RouterLink>
    </div>
    <div class="wrap flex h-16 items-center justify-between gap-4 sm:h-20">
      <RouterLink to="/" aria-label="Pawil Ventures home" class="shrink-0" @pointerenter="warm('/')" @focus="warm('/')"><BrandMark /></RouterLink>

      <nav aria-label="Main" class="hidden items-center text-sm font-semibold xl:flex">
        <template v-for="item in nav.header" :key="item.label">
          <div v-if="hasMenu(item)" class="relative" @mouseleave="leave">
            <button type="button" class="flex min-h-11 items-center gap-1 px-3 hover:text-brand-900" :aria-expanded="menu === item.label" @click="toggle(item.label)" @mouseenter="hover(item.label)">
              {{ item.label }} <Icon name="chevron" class="size-4" />
            </button>
            <div v-show="menu === item.label" class="absolute left-0 w-72 pt-1">
              <ul class="rounded-lg border border-line bg-white p-2 shadow-xl">
                <li v-for="c in children(item)" :key="c.to"><RouterLink :to="c.to" class="block rounded px-3 py-2 hover:bg-mist" :class="c.strong ? 'text-brand-700' : 'font-medium'" @pointerenter="warm(c.to)" @focus="warm(c.to)">{{ c.label }}</RouterLink></li>
              </ul>
            </div>
          </div>
          <RouterLink v-else :to="item.to" class="px-3 py-3 hover:text-brand-900" :exact-active-class="item.to === '/' ? 'text-brand-700' : ''" :active-class="item.to === '/' ? '' : 'text-brand-700'" @pointerenter="warm(item.to)" @focus="warm(item.to)">{{ item.label }}</RouterLink>
        </template>
      </nav>

      <div class="flex items-center gap-2">
        <button type="button" class="grid size-11 place-items-center rounded border border-line hover:bg-mist" :aria-label="dark ? 'Switch to light mode' : 'Switch to dark mode'" :title="dark ? 'Light mode' : 'Dark mode'" @click="toggleTheme"><Icon :name="dark ? 'sun' : 'moon'" class="size-5" /></button>
        <RouterLink :to="nav.cta.to" class="btn-brand max-sm:hidden" @pointerenter="warm(nav.cta.to)" @focus="warm(nav.cta.to)">{{ nav.cta.label }}</RouterLink>
        <button type="button" class="grid size-11 place-items-center rounded border border-line xl:hidden" :aria-expanded="open" aria-controls="mobile-menu" :aria-label="open ? 'Close menu' : 'Open menu'" @click="open = !open">
          <span class="relative block h-4 w-6" aria-hidden="true">
            <span class="absolute left-0 h-0.5 w-6 bg-current transition-all" :class="open ? 'top-[7px] rotate-45' : 'top-0'" />
            <span class="absolute top-[7px] left-0 h-0.5 w-6 bg-current transition-opacity" :class="open && 'opacity-0'" />
            <span class="absolute left-0 h-0.5 w-6 bg-current transition-all" :class="open ? 'top-[7px] -rotate-45' : 'top-[14px]'" />
          </span>
        </button>
      </div>
    </div>

    <!-- Hamburger menu for phones and tablets -->
    <nav v-show="open" id="mobile-menu" aria-label="Mobile" class="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-line bg-white xl:hidden">
      <ul class="wrap py-2">
        <li v-for="item in nav.header" :key="item.label" class="border-b border-line/70 last:border-0">
          <template v-if="hasMenu(item)">
            <button type="button" class="flex min-h-12 w-full items-center justify-between py-3 text-left text-base font-semibold hover:text-brand-900" :aria-expanded="group === item.label" @click="group = group === item.label ? '' : item.label">
              {{ item.label }} <Icon name="chevron" class="size-5 transition" :class="group === item.label && 'rotate-180'" />
            </button>
            <ul v-show="group === item.label" class="mb-2 ml-1 border-l-2 border-brand-100 pl-4">
              <li v-for="c in children(item)" :key="c.to"><RouterLink :to="c.to" class="block min-h-11 py-2.5 text-ink-soft hover:text-brand-900" :class="c.strong && 'font-semibold text-brand-700'" @pointerenter="warm(c.to)" @focus="warm(c.to)">{{ c.label }}</RouterLink></li>
            </ul>
          </template>
          <RouterLink v-else :to="item.to" class="flex min-h-12 items-center py-3 text-base font-semibold hover:text-brand-900" @pointerenter="warm(item.to)" @focus="warm(item.to)">{{ item.label }}</RouterLink>
        </li>
        <li class="grid gap-2 py-4 sm:grid-cols-2">
          <RouterLink :to="nav.cta.to" class="btn-brand w-full" @pointerenter="warm(nav.cta.to)" @focus="warm(nav.cta.to)">{{ nav.cta.label }}</RouterLink>
          <a :href="`tel:${site.phone?.replace(/\s/g, '')}`" class="btn-line w-full"><Icon name="phone" class="size-4" /> {{ site.phone }}</a>
        </li>
      </ul>
    </nav>
  </header>
</template>
