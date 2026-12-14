<script setup>
// Spam-protection widget. The dashboard chooses Cloudflare Turnstile or Google reCAPTCHA v2 / v3.
// It is a security control, so it does not wait for cookie consent.
const model = defineModel({ type: String, default: '' });
const { data: site } = await useSite();
const box = ref(null);
let widget = null;
let timer = null;

const provider = computed(() => (['turnstile', 'recaptcha-v2', 'recaptcha-v3'].includes(site.value.captchaProvider)
  ? site.value.captchaProvider
  : 'turnstile'));
const siteKey = computed(() => (provider.value === 'turnstile' ? site.value.turnstileSiteKey : site.value.recaptchaSiteKey));

function loadScript(id, src, done) {
  let script = document.getElementById(id);
  if (script) {
    if (window.turnstile || window.grecaptcha) done();
    else script.addEventListener('load', done);
    return;
  }
  script = Object.assign(document.createElement('script'), { id, src, async: true, defer: true });
  script.addEventListener('load', done);
  document.head.appendChild(script);
}

function renderTurnstile() {
  if (!box.value || !window.turnstile || widget !== null) return;
  widget = window.turnstile.render(box.value, {
    sitekey: siteKey.value,
    callback: (token) => { model.value = token; },
    'expired-callback': () => { model.value = ''; },
  });
}

function renderV2() {
  if (!box.value || !window.grecaptcha?.render || widget !== null) return;
  window.grecaptcha.ready(() => {
    widget = window.grecaptcha.render(box.value, {
      sitekey: siteKey.value,
      callback: (token) => { model.value = token; },
      'expired-callback': () => { model.value = ''; },
    });
  });
}

function runV3() {
  if (!window.grecaptcha?.ready) return;
  window.grecaptcha.ready(() => {
    window.grecaptcha.execute(siteKey.value, { action: 'submit' })
      .then((token) => { model.value = token; })
      .catch(() => { model.value = ''; });
  });
}

onMounted(() => {
  if (!siteKey.value || provider.value === 'none') return;
  if (provider.value === 'turnstile') {
    loadScript('turnstile-js', 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', renderTurnstile);
  } else if (provider.value === 'recaptcha-v2') {
    loadScript('recaptcha-js', 'https://www.google.com/recaptcha/api.js?render=explicit&hl=en', renderV2);
  } else {
    loadScript('recaptcha-js', `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey.value)}`, runV3);
    // A v3 token lasts two minutes. Refresh ahead of that so a slowly filled form still sends a live token.
    timer = setInterval(runV3, 100000);
  }
});

onUnmounted(() => {
  clearInterval(timer);
  if (widget === null) return;
  if (provider.value === 'turnstile') window.turnstile?.remove(widget);
  else if (provider.value === 'recaptcha-v2') window.grecaptcha?.reset(widget);
  widget = null;
});

// A token works once: get a new one after every submission.
defineExpose({
  reset: () => {
    model.value = '';
    if (provider.value === 'turnstile' && widget !== null) window.turnstile?.reset(widget);
    else if (provider.value === 'recaptcha-v2' && widget !== null) window.grecaptcha?.reset(widget);
    else if (provider.value === 'recaptcha-v3') runV3();
  },
});
</script>

<template><div ref="box" /></template>
