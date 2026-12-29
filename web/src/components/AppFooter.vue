<script setup>
const { data: site } = await useSite();
const { settingsOpen } = useConsent();
const year = new Date().getFullYear();
const router = useRouter();
const warmed = new Set();
const warm = (to) => {
  if (typeof to !== 'string' || warmed.has(to)) return;
  warmed.add(to);
  const comp = router.resolve(to).matched.find((m) => typeof m.components?.default === 'function')?.components?.default;
  comp?.();
};
const resources = computed(() => site.value.navigation.header.find((h) => h.kind === 'menu')?.children || []);
const social = {
  Facebook: 'M13.5 21v-8h2.7l.5-3.2h-3.2V7.9c0-.9.4-1.7 1.8-1.7h1.5V3.4S15.4 3.2 14.2 3.2c-2.6 0-4.1 1.5-4.1 4.3v2.3H7.4V13h2.7v8z',
  LinkedIn: 'M6.9 8.7H3.7V20h3.2zM5.3 4a1.9 1.9 0 100 3.800 1.9 1.9 0 000-3.800zM20.300 20v-6.200c0-3-1.600-4.400-3.800-4.400-1.700 0-2.500.9-2.900 1.600V8.700h-3.200V20h3.200v-6.300c0-.3 0-.7.100-.9.300-.7.900-1.300 2-1.300 1.400 0 2 1 2 2.600V20z',
  YouTube: 'M21.600 7.200a2.500 2.500 0 00-1.800-1.800C18.200 5 12 5 12 5s-6.200 0-7.800.4A2.500 2.500 0 002.400 7.200C2 8.800 2 12 2 12s0 3.200.4 4.800a2.500 2.500 0 001.800 1.800C5.800 19 12 19 12 19s6.200 0 7.800-.4a2.500 2.500 0 001.800-1.800c.4-1.600.4-4.800.4-4.800s0-3.200-.4-4.800zM10 15V9l5.200 3z',
  Instagram: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z',
  TikTok: 'M16.600 3h-3v12.300a2.700 2.700 0 11-2.700-2.700c.3 0 .5 0 .8.100V9.600a5.700 5.700 0 105 5.600V9a7 7 0 004 1.300V7.300A4.300 4.300 0 0116.600 3z',
};
</script>

<template>
  <footer class="site-footer border-t border-line bg-white text-ink-soft">
    <div class="wrap grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1.3fr_1fr_1.5fr]">
      <div>
        <BrandMark />
        <p class="mt-4 max-w-xs text-sm leading-relaxed">{{ site.branding.footerText }}</p>
        <ul class="mt-5 flex flex-wrap gap-2" aria-label="Social media">
          <li v-for="(url, name) in site.socials" :key="name">
            <a :href="url" target="_blank" rel="noopener" :aria-label="`Pawil Ventures on ${name}`" class="grid size-9 place-items-center rounded-full bg-brand-700 text-white transition hover:bg-brand-800">
              <svg v-if="social[name]" viewBox="0 0 24 24" class="size-4.5" fill="currentColor" aria-hidden="true"><path :d="social[name]" /></svg>
              <span v-else class="text-xs font-bold">{{ name.slice(0, 2) }}</span>
            </a>
          </li>
          <li v-if="site.whatsappChannelUrl"><a :href="site.whatsappChannelUrl" target="_blank" rel="noopener" aria-label="Pawil Ventures WhatsApp Channel" class="grid size-9 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white hover:bg-brand-800">WA</a></li>
        </ul>
      </div>
      <nav aria-label="Quick links">
        <h2 class="text-sm font-bold text-ink">Quick Links</h2>
        <ul class="mt-4 space-y-2 text-sm">
          <li v-for="l in site.navigation.footer" :key="l.to"><RouterLink class="hover:text-brand-700" :to="l.to" @pointerenter="warm(l.to)" @focus="warm(l.to)">{{ l.label }}</RouterLink></li>
          <li v-if="site.counts.team"><RouterLink class="hover:text-brand-700" to="/team" @pointerenter="warm('/team')" @focus="warm('/team')">Our team</RouterLink></li>
          <li v-if="site.hasProfile"><RouterLink class="hover:text-brand-700" to="/company-profile" @pointerenter="warm('/company-profile')" @focus="warm('/company-profile')">Company profile</RouterLink></li>
        </ul>
      </nav>
      <nav aria-label="Services">
        <h2 class="text-sm font-bold text-ink">Services</h2>
        <ul class="mt-4 space-y-2 text-sm">
          <li v-for="s in site.services" :key="s.slug"><RouterLink class="hover:text-brand-700" :to="`/services/${s.slug}`" @pointerenter="warm(`/services/${s.slug}`)" @focus="warm(`/services/${s.slug}`)">{{ s.title }}</RouterLink></li>
        </ul>
      </nav>
      <nav aria-label="Resources">
        <h2 class="text-sm font-bold text-ink">Resources</h2>
        <ul class="mt-4 space-y-2 text-sm">
          <li v-for="l in resources" :key="l.to"><RouterLink class="hover:text-brand-700" :to="l.to" @pointerenter="warm(l.to)" @focus="warm(l.to)">{{ l.label }}</RouterLink></li>
          <li v-for="l in site.locations" :key="l.slug"><RouterLink class="hover:text-brand-700" :to="`/locations/${l.slug}`" @pointerenter="warm(`/locations/${l.slug}`)" @focus="warm(`/locations/${l.slug}`)">{{ l.title.replace('Construction Company in ', 'Builders in ') }}</RouterLink></li>
        </ul>
      </nav>
      <div>
        <h2 class="text-sm font-bold text-ink">Contact Us</h2>
        <address class="mt-4 space-y-3 text-sm not-italic">
          <p class="flex gap-3"><Icon name="pin" class="mt-0.5 size-4 shrink-0 text-brand-700" />{{ site.address }}</p>
          <p class="flex gap-3"><Icon name="phone" class="mt-0.5 size-4 shrink-0 text-brand-700" /><a class="hover:text-brand-700" :href="`tel:${site.phone?.replace(/\s/g, '')}`">{{ site.phone }}</a></p>
          <p class="flex gap-3"><Icon name="check" class="mt-0.5 size-4 shrink-0 text-brand-700" /><a class="break-all hover:text-brand-700" :href="`mailto:${site.email}`">{{ site.email }}</a></p>
          <p class="flex gap-3"><Icon name="calendar" class="mt-0.5 size-4 shrink-0 text-brand-700" />{{ site.hours }}</p>
        </address>
      </div>
    </div>
    <div class="border-t border-line bg-brand-50">
      <div class="wrap flex flex-col gap-3 py-5 text-sm lg:flex-row lg:items-center lg:justify-between">
        <div class="max-w-md"><p class="font-bold text-ink">Newsletter</p><p class="text-xs">Building guides and project updates. Unsubscribe any time.</p></div>
        <div class="w-full max-w-md"><NewsletterForm /></div>
      </div>
    </div>
    <div class="border-t border-line">
      <div class="wrap flex flex-wrap items-center justify-between gap-3 py-5 text-xs">
        <p>© {{ year }} Pawil Ventures Limited. All rights reserved.</p>
        <div class="flex flex-wrap gap-5">
          <RouterLink to="/privacy" class="hover:text-brand-700" @pointerenter="warm('/privacy')" @focus="warm('/privacy')">Privacy policy</RouterLink>
          <RouterLink to="/terms" class="hover:text-brand-700" @pointerenter="warm('/terms')" @focus="warm('/terms')">Terms</RouterLink>
          <RouterLink to="/sitemap" class="hover:text-brand-700" @pointerenter="warm('/sitemap')" @focus="warm('/sitemap')">Sitemap</RouterLink>
          <button type="button" class="hover:text-brand-700" @click="settingsOpen = true">Cookie settings</button>
        </div>
      </div>
    </div>
  </footer>
</template>
