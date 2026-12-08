<script setup>
const { data: site } = await useSite();
const config = useRuntimeConfig();
const capturing = new URLSearchParams(window.location.search).has('pv_capture');
useHead({ titleTemplate: (title) => title || 'Pawil Ventures' });

onMounted(() => {
  if (new URLSearchParams(location.search).has('pv_capture')) return; // the page builder reading the page is not a visit
  visitInfo();
  // Visits arriving from AI answer engines feed the GEO panel.
  if (document.referrer && !sessionStorage.getItem('pv_ref')) {
    sessionStorage.setItem('pv_ref', '1');
    $fetch('/api/track', {
      method: 'POST', headers: { 'x-requested-with': 'pawil' },
      body: { type: 'ai_referral', referrer: document.referrer, page: location.pathname },
    }).catch(() => {});
  }
  document.addEventListener('click', (event) => {
    const href = event.target.closest?.('a')?.getAttribute('href') || '';
    if (href.startsWith('tel:')) trackClick('call_click');
    else if (href.startsWith('mailto:')) trackClick('email_click');
    else if (href.startsWith('https://wa.me/')) trackClick('whatsapp_click');
  });
});
// Organisation / LocalBusiness data on every page.
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org', ...businessSchema(site.value, config.public.siteUrl),
    }).replace(/</g, '\\u003c'),
  }],
});
</script>

<template>
  <div class="site-shell pb-16 md:pb-0">
    <a href="#main" class="sr-only z-50 rounded-lg bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
    <AppHeader />
    <main id="main" tabindex="-1" class="min-h-[100svh]">
      <slot />
    </main>
    <AppFooter />
    <FloatingActions />
    <ClientOnly><ChatWidget /></ClientOnly>
    <ClientOnly v-if="!capturing">
      <CookieBanner />
      <ThirdParty />
    </ClientOnly>
  </div>
</template>
