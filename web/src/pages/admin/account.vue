<script setup>
// The signed-in person's profile: banner and photo, a few figures about their work, their enquiries, and security.
const user = useAdminUser();
const avatar = useState('admin-avatar', () => '');
const { data, error, load } = useAdminData('/api/admin/profile');
const notice = ref('');
const busy = ref(false);

async function run(work, done) {
  error.value = '';
  notice.value = '';
  busy.value = true;
  try {
    await work();
    await load();
    notice.value = done;
    return true;
  } catch (e) {
    error.value = errorText(e);
    return false;
  } finally { busy.value = false; }
}
const me = computed(() => data.value?.user);
const initials = computed(() => String(me.value?.name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join(''));

// ── Profile details and photo ──
const editing = ref(false);
const form = reactive({ name: '', job_title: '', location: '' });
function edit() {
  Object.assign(form, { name: me.value.name, job_title: me.value.job_title || '', location: me.value.location || '' });
  editing.value = !editing.value;
}
async function saveProfile() {
  if (await run(() => adminFetch('/api/admin/profile', { method: 'PUT', body: { ...form } }), 'Profile saved.')) {
    editing.value = false;
    user.value = { ...user.value, name: form.name };
  }
}
async function photo(event) {
  const file = event.target.files[0];
  if (!file) return;
  const body = new FormData();
  body.append('file', file);
  await run(async () => { avatar.value = (await adminFetch('/api/admin/profile/avatar', { method: 'POST', body })).avatar; }, 'Photo updated.');
  event.target.value = '';
}
const removePhoto = () => run(async () => { await adminFetch('/api/admin/profile/avatar', { method: 'DELETE' }); avatar.value = ''; }, 'Photo removed.');

// ── Password and devices ──
const changing = ref(false);
const password = reactive({ current: '', password: '' });
async function savePassword() {
  if (await run(() => adminFetch('/api/auth/password', { method: 'POST', body: { ...password } }), 'Password changed. Your other devices were signed out.')) {
    Object.assign(password, { current: '', password: '' });
    changing.value = false;
  }
}
// ── Recovery codes: one-time codes for when the phone with the authenticator app is lost ──
const recovering = ref(false);
const recoveryPassword = ref('');
const newCodes = ref([]);
async function makeCodes() {
  await run(async () => {
    newCodes.value = (await adminFetch('/api/admin/profile/recovery-codes', { method: 'POST', body: { password: recoveryPassword.value } })).codes;
    recoveryPassword.value = '';
    recovering.value = false;
    await load();
  }, 'New recovery codes made. The old ones no longer work.');
}
function downloadCodes() {
  const text = `Pawil Ventures dashboard: recovery codes for ${me.value.email}\n\nEach code works once, in place of the authenticator app's code.\n\n${newCodes.value.join('\n')}\n`;
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: 'pawil-recovery-codes.txt' });
  a.click();
  URL.revokeObjectURL(a.href);
}
const signOutOthers = () => run(() => adminFetch('/api/admin/profile/sessions/sign-out-others', { method: 'POST' }), 'Other devices signed out.');

// ── Figures and tables ──
const figures = computed(() => (me.value?.role === 'editor'
  ? [[data.value.counts.changes, 'Content changes, 30 days'], [data.value.counts.uploads, 'Pictures uploaded'], [data.value.counts.signins, 'Sign-ins, 30 days'], [data.value.counts.sessions, 'Signed-in devices']]
  : [[data.value?.counts.assigned, 'Enquiries assigned to me'], [data.value?.counts.followUps, 'Open follow-ups'], [data.value?.counts.changes, 'Changes made, 30 days'], [data.value?.counts.signins, 'Sign-ins, 30 days']]));
const search = ref('');
const rows = computed(() => (data.value?.enquiries || []).filter((r) => `${r.name} ${r.ref} ${r.service || ''}`.toLowerCase().includes(search.value.trim().toLowerCase())));
const tones = { new: 1, contacted: 4, quoted: 3, won: 2, lost: 5 };
const day = (value) => (value ? new Date(value).toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' }) : '—');
const entity = (name) => String(name).replace(/_/g, ' ');
const device = (agent = '') => `${/Edg\//.test(agent) ? 'Edge' : /Firefox/.test(agent) ? 'Firefox' : /Chrome/.test(agent) ? 'Chrome' : /Safari/.test(agent) ? 'Safari' : 'Other browser'}${/Android/.test(agent) ? ' on Android' : /iPhone|iPad/.test(agent) ? ' on iOS' : /Windows/.test(agent) ? ' on Windows' : /Mac OS/.test(agent) ? ' on macOS' : ''}`;
</script>

<template>
  <div class="space-y-5">
    <!-- ═══════════════ BANNER AND PROFILE ═══════════════ -->
    <DashHero>
      <template #avatar>
        <div class="relative -mt-8 sm:-mt-12">
          <img v-if="me?.avatar" :src="me.avatar" :alt="me.name" class="size-28 rounded-full border-4 border-[var(--adm-surface)] object-cover shadow sm:size-32">
          <span v-else class="grid size-28 place-items-center rounded-full border-4 border-[var(--adm-surface)] bg-gradient-to-br from-[#047cac] to-[#024864] text-3xl font-bold text-white shadow sm:size-32">{{ initials }}</span>
          <label class="icon-btn absolute right-0 bottom-1 !size-9 cursor-pointer !rounded-full border border-[var(--adm-line)] !bg-[var(--adm-surface)] shadow focus-within:outline-2" title="Change photo">
            <Icon name="pencil" class="size-4" /><span class="sr-only">Change photo</span>
            <input type="file" accept="image/*" class="sr-only" :disabled="busy" @change="photo">
          </label>
        </div>
      </template>
      <template #title>
        <span class="inline-flex flex-wrap items-center gap-2">{{ me?.name || 'My profile' }}
          <span v-if="me?.totp_enabled" class="grid size-5 place-items-center rounded-full bg-[#1470d6] text-white" title="Two-factor sign-in is on"><Icon name="check" class="size-3.5" /></span>
        </span>
      </template>
      <template v-if="me" #about>
        <p class="font-medium capitalize">{{ me.job_title || me.role }}</p>
        <p class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span v-if="me.location" class="inline-flex items-center gap-1"><Icon name="pin" class="size-4" />{{ me.location }}</span>
          <span v-if="me.username" class="inline-flex items-center gap-1"><Icon name="user" class="size-4" />@{{ me.username }}</span>
          <span class="inline-flex items-center gap-1 break-all"><Icon name="mail" class="size-4" />{{ me.email }}</span>
          <span class="inline-flex items-center gap-1"><Icon name="calendar" class="size-4" />Joined {{ day(me.created_at) }}</span>
        </p>
      </template>
      <button v-if="me?.avatar" type="button" class="link !text-xs" :disabled="busy" @click="removePhoto">Remove photo</button>
      <button v-if="me" type="button" class="btn-line !min-h-10" :aria-expanded="editing" @click="edit"><Icon name="pencil" class="size-4" />Edit profile</button>
      <template v-if="data" #stats>
        <dl class="grid grid-cols-2 lg:grid-cols-4">
          <div v-for="[value, label] in figures" :key="label" class="flex flex-col-reverse items-center gap-1 border-[var(--adm-line)] px-3 py-5 text-center lg:border-l lg:first:border-l-0">
            <dt class="text-xs text-ink-soft">{{ label }}</dt><dd class="text-2xl font-semibold tabular-nums">{{ value }}</dd>
          </div>
        </dl>
      </template>
    </DashHero>

    <ToastOn type="error" :text="error" />
    <ToastOn type="success" :text="notice" />

    <!-- ═══════════════ EDIT PROFILE ═══════════════ -->
    <form v-if="editing" class="panel grid gap-3 sm:grid-cols-3" @submit.prevent="saveProfile">
      <FormField v-model="form.name" label="Name" maxlength="120" required />
      <FormField v-model="form.job_title" label="Job title" maxlength="120" optional />
      <FormField v-model="form.location" label="Location" maxlength="120" optional />
      <p class="text-xs text-ink-soft sm:col-span-3">Your email address and role are changed by an administrator under Users and roles.</p>
      <div class="flex gap-2 sm:col-span-3"><button class="btn-brand" :disabled="busy"><Icon name="save" class="size-4" />Save profile</button><button type="button" class="btn-line" @click="editing = false">Cancel</button></div>
    </form>

    <div v-if="data" class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <div class="min-w-0 space-y-5">
        <!-- ═══════════════ MY ENQUIRIES ═══════════════ -->
        <section v-if="me.role !== 'editor'" class="panel">
          <div class="mb-3 flex flex-wrap items-center gap-3">
            <h2 class="grow">My enquiries</h2>
            <input v-model="search" type="search" class="input !min-h-9 !w-52 !py-1" placeholder="Search…" aria-label="Search my enquiries">
            <RouterLink to="/admin/leads" class="btn-line !min-h-9 !py-1"><Icon name="eye" class="size-4" />View all</RouterLink>
          </div>
          <div class="overflow-x-auto">
            <table class="table">
              <thead><tr><th scope="col">Customer</th><th scope="col">Received</th><th scope="col">Follow-up</th><th scope="col">Stage</th></tr></thead>
              <tbody>
                <tr v-for="r in rows.slice(0, 8)" :key="r.id">
                  <td><RouterLink :to="{ path: '/admin/leads', query: { id: r.id } }" class="font-semibold hover:underline">{{ r.name }}</RouterLink><span class="block text-xs text-ink-soft">{{ r.ref }} · {{ r.service || r.type }}</span></td>
                  <td class="text-xs whitespace-nowrap">{{ day(r.created_at) }}</td>
                  <td class="text-xs whitespace-nowrap">{{ day(r.follow_up_at) }}</td>
                  <td><span class="stage" :style="{ '--tone': `var(--series-${tones[r.stage]})` }">{{ r.stage }}</span></td>
                </tr>
                <tr v-if="!rows.length"><td colspan="4" class="text-ink-soft">{{ search ? 'Nothing matches that search.' : 'No enquiries are assigned to you yet. Set the owner on an enquiry to see it here.' }}</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- ═══════════════ MY RECENT ACTIVITY ═══════════════ -->
        <section class="panel">
          <h2 class="mb-3">My recent activity</h2>
          <ul class="space-y-3">
            <li v-for="(a, i) in data.activity" :key="i" class="flex items-center gap-3 text-sm">
              <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--adm-active)] text-[var(--adm-accent)]"><Icon name="pencil" class="size-4" /></span>
              <span class="min-w-0 grow capitalize">{{ a.action }} · {{ entity(a.entity) }} #{{ a.entity_id }}</span>
              <span class="shrink-0 text-xs text-ink-soft">{{ dateTime(a.created_at) }}</span>
            </li>
            <li v-if="!data.activity.length" class="text-sm text-ink-soft">Your changes will be listed here.</li>
          </ul>
        </section>
      </div>

      <!-- ═══════════════ ACCOUNT AND SECURITY ═══════════════ -->
      <div class="min-w-0 space-y-5">
        <section class="panel">
          <h2 class="border-b border-[var(--adm-line)] pb-3">Account &amp; security</h2>
          <div class="flex items-center justify-between gap-3 py-3 text-sm"><span>Password</span><button type="button" class="link" :aria-expanded="changing" @click="changing = !changing">Change password</button></div>
          <form v-if="changing" class="space-y-3 pb-4" @submit.prevent="savePassword">
            <FormField v-model="password.current" label="Current password" type="password" autocomplete="current-password" required />
            <FormField v-model="password.password" label="New password (12+ characters)" type="password" autocomplete="new-password" minlength="12" required />
            <button class="btn-brand" :disabled="busy"><Icon name="save" class="size-4" />Save new password</button>
          </form>
          <div class="flex items-center justify-between gap-3 border-t border-[var(--adm-line)] py-3 text-sm"><span>Two-factor sign-in</span><span class="stage" :style="{ '--tone': me.totp_enabled ? 'var(--series-2)' : 'var(--series-4)' }">{{ me.totp_enabled ? 'On' : 'Set up at next sign-in' }}</span></div>
          <div v-if="me.totp_enabled" class="flex items-center justify-between gap-3 border-t border-[var(--adm-line)] py-3 text-sm"><span>Recovery codes: <strong>{{ me.recoveryLeft }}</strong> left</span><button type="button" class="link" :aria-expanded="recovering" @click="recovering = !recovering">Make new codes</button></div>
          <form v-if="recovering" class="space-y-3 pb-4" @submit.prevent="makeCodes">
            <p class="text-xs text-ink-soft">New codes replace the old ones. Each works once if you lose your phone.</p>
            <FormField v-model="recoveryPassword" label="Your password" type="password" autocomplete="current-password" required />
            <button class="btn-brand" :disabled="busy"><Icon name="shield" class="size-4" />Make new codes</button>
          </form>
          <div v-if="newCodes.length" class="space-y-2 pb-4">
            <ul class="grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--adm-line)] p-3 font-mono text-sm"><li v-for="c in newCodes" :key="c" class="text-center">{{ c }}</li></ul>
            <div class="flex gap-2"><button type="button" class="btn-line !min-h-9" @click="downloadCodes"><Icon name="download" class="size-4" />Download</button><button type="button" class="link text-xs" @click="newCodes = []">I have saved them</button></div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--adm-line)] pt-3 text-sm"><span>Signed-in devices: <strong>{{ data.counts.sessions }}</strong></span><button type="button" class="link" :disabled="busy || data.counts.sessions < 2" @click="signOutOthers">Sign out the others</button></div>
        </section>
        <section class="panel">
          <h2 class="mb-3">Recent sign-ins</h2>
          <ul class="space-y-3 text-sm">
            <li v-for="(s, i) in data.signins" :key="i" class="flex items-center gap-3">
              <span class="size-2.5 shrink-0 rounded-full" :class="s.success ? 'bg-emerald-500' : 'bg-red-500'" />
              <span class="min-w-0 grow"><span class="block truncate">{{ device(s.user_agent) }}</span><span class="block text-xs text-ink-soft">{{ s.success ? 'Successful' : `Failed: ${s.reason}` }} · {{ s.ip }}</span></span>
              <span class="shrink-0 text-xs text-ink-soft">{{ dateTime(s.created_at) }}</span>
            </li>
            <li v-if="!data.signins.length" class="text-ink-soft">No sign-ins recorded.</li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>
