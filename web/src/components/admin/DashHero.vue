<script setup>
// The banner at the top of every dashboard page: a solid band in the brand blue. Under it: an icon (or a photo in the
// #avatar slot), the title, a short line about the page, and the page's buttons. Pass `image` to show a picture instead.
defineProps({ image: { type: String, default: '' } });
const route = useRoute();
// Icon by address, so that pages do not have to say.
const icons = [['/admin/notifications', 'bell'], ['/admin/account', 'user'], ['/admin/analytics', 'chart'], ['/admin/leads', 'inbox'], ['/admin/bookings', 'calendar'], ['/admin/contacts', 'users'],
  ['/admin/conversations', 'message'], ['/admin/marketing', 'megaphone'], ['/admin/campaigns', 'mail'], ['/admin/automations', 'megaphone'], ['/admin/subscribers', 'mail'],
  ['/admin/page-builder', 'pencil'], ['/admin/home-page', 'home'], ['/admin/content', 'file'], ['/admin/media', 'file'], ['/admin/menus', 'menu'], ['/admin/banners', 'file'],
  ['/admin/blog-scheduler', 'calendar'], ['/admin/blog-bulk', 'calendar'], ['/admin/report', 'chart'], ['/admin/geo', 'globe'], ['/admin/settings', 'cog'], ['/admin/users', 'users'],
  ['/admin/security', 'shield'], ['/admin/server', 'cog']];
const icon = computed(() => icons.find(([path]) => route.path.startsWith(path))?.[1] || 'grid');
</script>

<template>
  <header class="panel overflow-hidden !p-0">
    <div class="dash-banner h-16 bg-cover bg-center sm:h-24" :style="image ? { backgroundImage: `url(${image})` } : { background: 'var(--brand-blue, #05a7e8)' }" aria-hidden="true" />
    <div class="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 pb-3 sm:px-5">
      <div class="relative -mt-7 shrink-0">
        <slot name="avatar">
          <span class="grid size-14 place-items-center rounded-full border-4 border-[var(--adm-surface)] bg-[var(--adm-active)] text-[var(--adm-accent)] shadow-sm sm:size-16"><Icon :name="icon" class="size-6" /></span>
        </slot>
      </div>
      <div class="min-w-0 grow basis-64 pt-2">
        <slot name="back" />
        <h1 class="break-words"><slot name="title" /></h1>
        <div v-if="$slots.about" class="mt-1 max-w-3xl text-sm text-ink-soft"><slot name="about" /></div>
      </div>
      <div v-if="$slots.default" class="flex flex-wrap items-end gap-2 pt-3"><slot /></div>
    </div>
    <div v-if="$slots.stats" class="border-t border-[var(--adm-line)]"><slot name="stats" /></div>
  </header>
</template>
