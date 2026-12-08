<script setup>
// ACCOUNT SETUP for someone the admin added under Users and roles (an editor, sales staff or another admin).
// The setup link opens this page. Four steps: your details and username, a password, two-step sign-in with an
// authenticator app, and eight recovery codes. Nothing is saved until the last step, so an unfinished setup
// leaves the account as it was and the link keeps working until it expires.
useSeoMeta({ title: 'Set up your account | Pawil Ventures', robots: 'noindex, nofollow' });
const route = useRoute();
const router = useRouter();
const token = ref('');
const invite = ref(null); // name, email, role
const step = ref(0);
const steps = ['Your details', 'Password', 'Two-step sign-in', 'Recovery codes'];
const form = reactive({ name: '', username: '', job_title: '', password: '', confirm: '', code: '', remember: false });
const app = ref(null); // QR code and key for the authenticator app
const codes = ref([]);
const saved = ref(false);
const signedIn = ref(null);
const heading = ref(null);
const loadError = ref('');
const { busy, errors, submit } = useSubmit();

// The token arrives after the # in the link. It is read once, then removed from the address bar.
onMounted(async () => {
  const found = new URLSearchParams(route.hash.slice(1)).get('token');
  if (!found) return;
  token.value = found;
  router.replace({ path: route.path });
  const result = await submit('/api/auth/setup/check', { token: found });
  if (!result) { loadError.value = 'This setup link is not valid or has expired. Ask your administrator for a new one.'; return; }
  invite.value = result;
  Object.assign(form, { name: result.name, username: result.username });
});

// ── Password rules, shown as a checklist while typing ──
const rules = computed(() => {
  const p = form.password;
  const lower = p.toLowerCase();
  return [
    ['At least 12 characters', p.length >= 12],
    ['Letters and numbers, or a few words together', /[a-z]/i.test(p) && (/\d/.test(p) || /\s|[^a-z0-9]/i.test(p) || p.length >= 16)],
    ['Does not contain your username or email name', p.length > 0 && !(form.username && lower.includes(form.username.toLowerCase())) && !(invite.value && lower.includes(invite.value.email.split('@')[0].toLowerCase()))],
    ['Both passwords match', p.length > 0 && p === form.confirm],
  ];
});
const passwordOk = computed(() => rules.value.every(([, ok]) => ok));
const usernameOk = computed(() => /^[a-z0-9][a-z0-9._-]{2,29}$/i.test(form.username));

async function go(next) {
  step.value = next;
  await nextTick();
  heading.value?.focus();
}
async function next() {
  if (step.value === 0) { if (form.name.trim() && usernameOk.value) go(1); return; }
  if (step.value === 1) {
    if (!passwordOk.value) return;
    if (!app.value) app.value = await submit('/api/auth/setup/authenticator', { token: token.value });
    if (app.value) go(2);
    return;
  }
  if (step.value === 2) {
    const result = await submit('/api/auth/setup/finish', { token: token.value, ...form, confirm: undefined });
    if (!result) {
      // A field from an earlier step was refused (such as a username already taken): go back to it.
      if (errors.value.username || errors.value.name) go(0);
      else if (errors.value.password) go(1);
      return;
    }
    form.password = form.confirm = form.code = '';
    codes.value = result.recoveryCodes;
    signedIn.value = result.user;
    go(3);
  }
}

function download() {
  const text = `Pawil Ventures dashboard: recovery codes for ${invite.value.email}\n\nEach code works once, in place of the authenticator app's code.\n\n${codes.value.join('\n')}\n`;
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: 'pawil-recovery-codes.txt' });
  link.click();
  URL.revokeObjectURL(link.href);
}
async function copy() {
  await navigator.clipboard?.writeText(codes.value.join('\n')).catch(() => {});
  toast.success('Copied');
}
async function finish() {
  useAdminUser().value = signedIn.value;
  await navigateTo(signedIn.value.role === 'editor' ? '/editor' : '/admin');
}
</script>

<template>
  <AuthPanel title="Set up your account" :intro="invite ? `Welcome to the Pawil Ventures dashboard. You were added as ${invite.role === 'admin' ? 'an admin' : `an ${invite.role}`}.` : 'Finish setting up your dashboard account.'">
    <div v-if="loadError || (!token && !invite)" class="mt-6 text-sm">
      <p>{{ loadError || 'Open this page from the setup link your administrator sent you.' }}</p>
      <RouterLink to="/pvl" class="link mt-3">Go to sign in</RouterLink>
    </div>
    <p v-else-if="!invite" class="mt-6 text-sm text-ink-soft" role="status">Checking your link…</p>

    <form v-else class="mt-6 space-y-4" @submit.prevent="step === 3 ? finish() : next()">
      <ol class="flex gap-1.5" aria-label="Progress">
        <li v-for="(name, i) in steps" :key="name" class="flex-1" :aria-current="i === step ? 'step' : undefined">
          <span class="block h-1.5 rounded-full" :class="i <= step ? 'bg-brand-700' : 'bg-line'" />
          <span class="mt-1 block text-[0.65rem] font-semibold leading-tight" :class="i === step ? 'text-ink' : 'text-ink-soft'">{{ name }}</span>
        </li>
      </ol>
      <h2 ref="heading" tabindex="-1" class="text-lg outline-none">Step {{ step + 1 }} of 4: {{ steps[step] }}</h2>

      <!-- 1. Details -->
      <div v-if="step === 0" class="space-y-4">
        <p class="text-sm text-ink-soft">Signed in as <strong class="text-ink">{{ invite.email }}</strong>. Choose how your name appears and the username you will sign in with.</p>
        <FormField v-model="form.name" label="Your full name" autocomplete="name" maxlength="120" required :error="errors.name" />
        <FormField v-model="form.username" label="Username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" required :error="errors.username || (form.username && !usernameOk ? '3 to 30 letters, numbers, dots, dashes or underscores' : '')" />
        <FormField v-model="form.job_title" label="Job title" maxlength="120" optional />
      </div>

      <!-- 2. Password -->
      <div v-else-if="step === 1" class="space-y-4">
        <FormField v-model="form.password" label="Password" type="password" autocomplete="new-password" minlength="12" maxlength="200" required :error="errors.password" />
        <FormField v-model="form.confirm" label="Repeat the password" type="password" autocomplete="new-password" minlength="12" maxlength="200" required />
        <ul class="space-y-1 text-xs" aria-live="polite">
          <li v-for="[text, ok] in rules" :key="text" class="flex items-center gap-2" :class="ok ? 'text-green-700' : 'text-ink-soft'"><Icon :name="ok ? 'check' : 'close'" class="size-3.5 shrink-0" />{{ text }}</li>
        </ul>
        <p class="text-xs text-ink-soft">Tip: a short sentence you will remember, such as three or four random words, is strong and easy to type.</p>
      </div>

      <!-- 3. Two-step sign-in -->
      <div v-else-if="step === 2" class="space-y-4">
        <p class="text-sm">Two-step sign-in is required. Scan this code with Google Authenticator, Microsoft Authenticator or a similar app, then type the 6-digit code it shows.</p>
        <img :src="app.qr" alt="QR code for your authenticator app" class="mx-auto size-44">
        <p class="text-xs break-all text-ink-soft">Or enter this key manually: <code>{{ app.secret }}</code></p>
        <FormField v-model="form.code" label="6-digit code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required :error="errors.code" />
        <label class="flex min-h-10 cursor-pointer items-center gap-2 text-sm"><input v-model="form.remember" type="checkbox" class="size-4 accent-brand-700"> Keep me signed in on this device</label>
      </div>

      <!-- 4. Recovery codes -->
      <div v-else class="space-y-4">
        <p class="rounded-lg bg-brand-50 p-3 text-sm text-navy-900">Your account is ready and you are signed in.</p>
        <p class="text-sm">If you lose your phone, each of these codes lets you sign in once instead of the app's code. Keep them somewhere safe, such as a password manager. They will not be shown again.</p>
        <ul class="grid grid-cols-2 gap-2 rounded-lg border border-line bg-slate-50 p-3 font-mono text-sm">
          <li v-for="c in codes" :key="c" class="text-center">{{ c }}</li>
        </ul>
        <div class="flex gap-2"><button type="button" class="btn-line grow" @click="download"><Icon name="download" class="size-4" />Download</button><button type="button" class="btn-line grow" @click="copy"><Icon name="copy" class="size-4" />Copy</button></div>
        <label class="flex cursor-pointer items-start gap-2 text-sm"><input v-model="saved" type="checkbox" class="mt-0.5 size-4 accent-brand-700"> I have saved my recovery codes</label>
      </div>

      <div class="flex justify-between gap-3">
        <button v-if="step > 0 && step < 3" type="button" class="btn-line" @click="go(step - 1)">Back</button><span v-else />
        <button class="btn rounded-full bg-navy-900 px-6 py-3 text-white hover:bg-navy-800" :disabled="busy || (step === 0 && (!usernameOk || !form.name.trim())) || (step === 1 && !passwordOk) || (step === 3 && !saved)">
          {{ busy ? 'Checking…' : step === 2 ? 'Finish setup' : step === 3 ? 'Go to my dashboard' : 'Continue' }}
        </button>
      </div>
    </form>
  </AuthPanel>
</template>
