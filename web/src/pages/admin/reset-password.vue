<script setup>
useSeoMeta({ title: 'Reset password | Pawil Ventures', robots: 'noindex, nofollow' });
const route = useRoute();
const router = useRouter();
const token = ref('');
const form = reactive({ password: '', confirm: '' });
const done = ref(false);
const mismatch = ref(false);
const { busy, message, submit } = useSubmit();

// The token arrives after the # in the emailed link. It is read once, then removed from the address bar.
onMounted(() => {
  const found = new URLSearchParams(route.hash.slice(1)).get('token');
  if (!found) return;
  token.value = found;
  router.replace({ path: route.path });
});

async function save() {
  mismatch.value = form.password !== form.confirm;
  if (mismatch.value) return;
  if (!(await submit('/api/auth/reset', { token: token.value, password: form.password }))) return;
  done.value = true;
  form.password = form.confirm = '';
}
</script>

<template>
  <AuthPanel title="Reset your password" intro="Choose a new password of at least 12 characters.">
    <div v-if="done" role="status" class="mt-6 space-y-4">
      <p class="rounded-lg bg-brand-50 p-4 text-sm text-navy-900">Your password has been changed and all other sessions have been signed out.</p>
      <RouterLink to="/pvl" class="btn w-full rounded-full bg-navy-900 py-3 text-white hover:bg-navy-800">Sign in</RouterLink>
    </div>
    <div v-else-if="!token" class="mt-6 text-sm">
      <p>Open this page from the link in your reset email.</p>
      <RouterLink to="/admin/forgot-password" class="link mt-3">Send me a new link</RouterLink>
    </div>
    <form v-else class="mt-6 space-y-4" @submit.prevent="save">
      <FormField v-model="form.password" label="New password" type="password" autocomplete="new-password" minlength="12" maxlength="200" required />
      <FormField v-model="form.confirm" label="Repeat the new password" type="password" autocomplete="new-password" minlength="12" maxlength="200" required />
      <p v-if="mismatch" role="alert" class="error-text">The two passwords do not match.</p>
      <button class="btn w-full rounded-full bg-navy-900 py-3 text-white hover:bg-navy-800" :disabled="busy">{{ busy ? 'Saving…' : 'Save new password' }}</button>
      <RouterLink to="/admin/forgot-password" class="link text-sm">Send me a new link</RouterLink>
    </form>
    <RouterLink v-if="!done" to="/pvl" class="link mt-5 text-sm">Back to sign in</RouterLink>
  </AuthPanel>
</template>
