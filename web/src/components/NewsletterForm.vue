<script setup>
const id = useId();
const email = ref('');
const website = ref('');
const turnstile = ref('');
const box = ref(null);
const done = ref('');
const active = ref(false); // Turnstile loads only once someone uses the form
const { busy, message, submit } = useSubmit();

async function send() {
  const result = await submit('/api/newsletter', {
    email: email.value, website: website.value, turnstile: turnstile.value, page: location.pathname,
  });
  box.value?.reset();
  if (result) {
    done.value = result.message;
    dataLayer('newsletter_signup');
  }
}
</script>

<template>
  <p v-if="done" role="status" class="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-ink">{{ done }}</p>
  <form v-else class="mt-4" @submit.prevent="send" @focusin="active = true">
    <label :for="id" class="sr-only">Email address</label>
    <div class="flex gap-2">
      <input :id="id" v-model="email" type="email" required autocomplete="email" placeholder="you@example.com" class="input">
      <button class="btn-brand" :disabled="busy">Subscribe</button>
    </div>
    <HoneypotField v-model="website" />
    <TurnstileBox v-if="active" ref="box" v-model="turnstile" class="mt-2" />
  </form>
</template>
