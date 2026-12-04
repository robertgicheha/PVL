<script setup>
// Cloudflare Turnstile anti-spam. It is a security control, so it does not wait for cookie consent.
const model = defineModel({ type: String, default: '' });
const { data: site } = await useSite();
const box = ref(null);
let widget = null;

onMounted(() => {
  if (!site.value.turnstileSiteKey) return;
  const render = () => {
    if (!box.value || widget !== null) return;
    widget = window.turnstile.render(box.value, {
      sitekey: site.value.turnstileSiteKey,
      callback: (token) => { model.value = token; },
      'expired-callback': () => { model.value = ''; },
    });
  };
  if (window.turnstile) return render();
  let script = document.getElementById('turnstile-js');
  if (!script) {
    script = Object.assign(document.createElement('script'), {
      id: 'turnstile-js', src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true,
    });
    document.head.appendChild(script);
  }
  script.addEventListener('load', render);
});
onUnmounted(() => { if (widget !== null) window.turnstile?.remove(widget); });

// A token works once: get a new one after every submission.
defineExpose({ reset: () => { if (widget !== null) window.turnstile.reset(widget); model.value = ''; } });
</script>

<template><div ref="box" /></template>
