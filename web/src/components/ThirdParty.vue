<script setup>
// Loads Tag Manager (which carries GA4) and live chat only for the categories a visitor allowed.
const { data: site } = await useSite();
const { consent, decided } = useConsent();
const loaded = new Set();

function addScript(key, src) {
  if (loaded.has(key)) return;
  loaded.add(key);
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function apply() {
  if (!decided.value) return;
  const choice = consent.value;
  const { gtmId, clarityId, tawkId, crispId, chatProvider } = site.value;
  // Older settings had no provider choice: a saved ID meant that provider was on.
  const provider = chatProvider || (tawkId ? 'tawk' : crispId ? 'crisp' : 'none');
  if (gtmId && (choice.analytics || choice.marketing)) {
    window.dataLayer = window.dataLayer || [];
    // Google Consent Mode v2 expects the arguments object, not an array.
    const gtag = function gtag() { window.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
    const state = (granted) => (granted ? 'granted' : 'denied');
    gtag('consent', loaded.has('gtm') ? 'update' : 'default', {
      analytics_storage: state(choice.analytics), ad_storage: state(choice.marketing),
      ad_user_data: state(choice.marketing), ad_personalization: state(choice.marketing),
    });
    if (!loaded.has('gtm')) window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    addScript('gtm', `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`);
  }
  // Microsoft Clarity (heatmaps and session replays) runs only after the visitor allows analytics.
  if (clarityId && choice.analytics) {
    window.clarity = window.clarity || function clarity() { (window.clarity.q = window.clarity.q || []).push(arguments); }; // eslint-disable-line prefer-rest-params
    window.clarity('consentv2', { ad_Storage: choice.marketing ? 'granted' : 'denied', analytics_Storage: 'granted' });
    addScript('clarity', `https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`);
  }
  if (choice.functional) {
    // WhatsApp stays available as the fallback when chat agents are offline or chat is declined.
    if (provider === 'crisp' && crispId) {
      window.$crisp = window.$crisp || [];
      window.CRISP_WEBSITE_ID = crispId;
      window.$crisp.push(['config', 'position:reverse', [true]]);
      addScript('chat', 'https://client.crisp.chat/l.js');
    } else if (provider === 'tawk' && tawkId) {
      window.Tawk_API = window.Tawk_API || {};
      window.Tawk_API.customStyle = { visibility: { desktop: { position: 'bl' }, mobile: { position: 'bl', yOffset: 76 } } };
      addScript('chat', `https://embed.tawk.to/${tawkId.includes('/') ? tawkId : `${tawkId}/default`}`);
    }
  }
}

onMounted(apply);
watch(consent, apply, { deep: true });
</script>

<template><span hidden /></template>
