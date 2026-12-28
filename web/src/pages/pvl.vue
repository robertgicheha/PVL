<script setup>
useSeoMeta({ title: 'Sign in | Pawil Ventures', robots: 'noindex, nofollow' });
// The form always starts empty: nothing typed here is kept on the device. "Remember me" only keeps the session.
const route = useRoute();
const form = reactive({ email: '', password: '', remember: false });
// Read-only until a field is focused, so the browser does not fill in saved details when the page opens.
const locked = ref(true);
onMounted(() => {
  try { localStorage.removeItem('pv_admin_email'); } catch { /* storage is blocked: nothing was saved */ }
});
const code = ref('');
const challenge = ref(null);
const useRecovery = ref(false); // the phone is lost: a recovery code from account setup works once instead
const { busy, message, submit } = useSubmit();

async function signIn() {
  const result = await submit('/api/auth/login', { ...form });
  if (result) challenge.value = result;
}
async function verify() {
  const result = await submit('/api/auth/totp', { pending: challenge.value.pending, code: code.value });
  if (!result) return;
  useAdminUser().value = result.user;
  form.password = '';
  if (result.recoveryLeft !== undefined) window.alert(`Signed in with a recovery code. ${result.recoveryLeft} left. Make new codes under My profile.`);
  const next = String(route.query.next || '');
  const destination = next.startsWith('/admin/') && !next.includes('//') ? next : (result.user.role === 'editor' ? '/editor' : '/admin');
  await navigateTo(destination);
}
</script>

<template>
  <AuthPanel :title="challenge ? 'Verify it is you' : 'Dashboard sign in'" :intro="challenge ? 'One more step to protect the website.' : 'For Pawil Ventures staff. Use the account you were given.'">
    <form v-if="!challenge" class="mt-6 space-y-4" autocomplete="off" @submit.prevent="signIn">
      <FormField v-model="form.email" label="Email or username" type="text" name="pv-email" autocomplete="off" autocapitalize="none" spellcheck="false" :readonly="locked" placeholder="Enter your email or username" required @focus="locked = false" />
      <FormField v-model="form.password" label="Password" type="password" name="pv-pass" autocomplete="new-password" :readonly="locked" placeholder="Enter your password" required @focus="locked = false" />
      <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label class="flex min-h-10 cursor-pointer items-center gap-2"><input v-model="form.remember" type="checkbox" class="size-4 accent-brand-700"> Remember me</label>
        <RouterLink to="/admin/forgot-password" class="link">Forgot password?</RouterLink>
      </div>
      <button class="btn w-full rounded-full bg-navy-900 py-3 text-white hover:bg-navy-800" :disabled="busy">{{ busy ? 'Checking…' : 'Sign in' }}</button>
    </form>
    <form v-else class="mt-6 space-y-4" @submit.prevent="verify">
      <template v-if="challenge.step === 'enrol'">
        <p class="text-sm">Two-factor authentication is required. Scan this code with Google Authenticator, Microsoft Authenticator or a similar app.</p>
        <img :src="challenge.qr" alt="QR code for your authenticator app" class="mx-auto size-44">
        <p class="text-xs break-all text-ink-soft">Or enter this key manually: <code>{{ challenge.secret }}</code></p>
      </template>
      <FormField v-if="!useRecovery" v-model="code" label="6-digit code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required />
      <FormField v-else v-model="code" label="Recovery code" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="9" pattern="[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}" placeholder="xxxx-xxxx" required />
      <button v-if="challenge.step === 'totp'" type="button" class="link text-sm" @click="useRecovery = !useRecovery; code = ''">{{ useRecovery ? 'Use the code from my app' : 'Lost your phone? Use a recovery code' }}</button>
      <button class="btn w-full rounded-full bg-navy-900 py-3 text-white hover:bg-navy-800" :disabled="busy">{{ busy ? 'Checking…' : 'Sign in' }}</button>
      <button type="button" class="link w-full justify-center" @click="challenge = null; code = ''; useRecovery = false">Start again</button>
    </form>
  </AuthPanel>
</template>
