<script setup>
const { data, error, load } = useAdminData('/api/admin/users', []);
const form = reactive({ name: '', email: '', role: 'editor', password: '' });
// The usual way: add the person by email and send them a setup link. They choose their own username, password,
// two-step sign-in and recovery codes. The temporary-password form is kept for when there is no other way.
const invite = reactive({ name: '', email: '', role: 'editor' });
const link = ref(null); // { name, link, emailed } after an invite or a new link
const withPassword = ref(false);
async function act(url, method, body) {
  try {
    const result = await adminFetch(url, { method, body });
    await load();
    return result || true;
  } catch (e) {
    error.value = errorText(e);
    return false;
  }
}
async function create() {
  if (await act('/api/admin/users', 'POST', { ...form })) Object.assign(form, { name: '', email: '', password: '' });
}
async function sendInvite() {
  const result = await act('/api/admin/users/invite', 'POST', { ...invite });
  if (!result) return;
  link.value = { name: invite.name || invite.email, ...result };
  Object.assign(invite, { name: '', email: '' });
}
async function newLink(user) {
  if (!window.confirm(`Send ${user.name} a new setup link? Their current password and two-step sign-in stop working, and they are signed out until they finish setup.`)) return;
  const result = await act(`/api/admin/users/${user.id}/setup-link`, 'POST');
  if (result) link.value = { name: user.name, ...result };
}
async function copyLink() {
  await navigator.clipboard?.writeText(link.value.link).catch(() => {});
  toast.success('Link copied');
}
const whatsapp = computed(() => link.value && `https://wa.me/?text=${encodeURIComponent(`Hello ${link.value.name}, here is the link to set up your Pawil Ventures dashboard account. It works once and expires in 72 hours: ${link.value.link}`)}`);
const patch = (user, body) => act(`/api/admin/users/${user.id}`, 'PATCH', body);
const twoFactor = (u) => (u.setup_pending ? 'Setup pending' : u.totp_enabled ? 'On' : 'Set up at next sign-in');
const card = (u) => ({ title: u.name, sub: [u.username && `@${u.username}`, u.email].filter(Boolean).join(' · '), meta: [twoFactor(u)], status: u.setup_pending ? 'pending' : u.active ? 'active' : 'disabled', icon: 'user' });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Users and roles</template>
      <template #about><strong>Admin</strong>: everything. <strong>Editor</strong>: sees the whole dashboard and edits the website, but not Settings, Users &amp; system or the admin's blog schedule. <strong>Sales</strong>: leads and bookings. When staff leave, select Disable: access ends immediately.</template>
    </DashHero>
    <ToastOn type="error" :text="error" />

    <!-- The link to send, after adding someone -->
    <section v-if="link" class="panel space-y-3 border-2 border-[var(--adm-accent)]" role="status">
      <div class="flex items-start justify-between gap-3">
        <h2>Setup link for {{ link.name }}</h2>
        <button type="button" class="icon-btn" aria-label="Close" @click="link = null"><Icon name="close" class="size-4" /></button>
      </div>
      <p class="text-sm">{{ link.emailed ? 'It has been emailed to them. You can also send it on WhatsApp.' : 'Email is not set up, so send it yourself, for example on WhatsApp.' }} It works once and expires in 72 hours.</p>
      <input class="input font-mono text-xs" :value="link.link" readonly aria-label="Setup link" @focus="$event.target.select()">
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn-dark" @click="copyLink"><Icon name="copy" class="size-4" />Copy link</button>
        <a :href="whatsapp" target="_blank" rel="noopener" class="btn-line"><Icon name="message" class="size-4" />Send on WhatsApp</a>
      </div>
    </section>

    <DashList :items="data || []" :card="card" name="users" empty="Nothing here yet.">
      <div class="panel overflow-x-auto">
        <table class="table">
          <thead><tr><th>Name</th><th>Role</th><th>2FA</th><th>Actions</th></tr></thead>
          <tbody>
            <tr v-for="u in data" :key="u.id">
              <td>{{ u.name }}<br><span class="text-xs">{{ u.username ? `@${u.username} · ` : '' }}{{ u.email }}</span></td>
              <td><select class="input" :aria-label="`Role for ${u.name}`" :value="u.role" @change="patch(u, { role: $event.target.value })"><option v-for="r in ['admin', 'editor', 'sales']" :key="r">{{ r }}</option></select></td>
              <td><span :class="u.setup_pending && 'font-semibold text-amber-700'">{{ twoFactor(u) }}</span></td>
              <td class="space-x-3 whitespace-nowrap">
                <button type="button" class="link" @click="patch(u, { active: !u.active })">{{ u.active ? 'Disable' : 'Enable' }}</button>
                <button type="button" class="link" @click="patch(u, { signOut: true })">Sign out</button>
                <button type="button" class="link" @click="patch(u, { reset2fa: true })">Reset 2FA</button>
                <button type="button" class="link" @click="newLink(u)">{{ u.setup_pending ? 'New setup link' : 'Set up again' }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <template #actions="{ row }">
          <select class="mini-select" :aria-label="`Role for ${row.name}`" :value="row.role" @change="patch(row, { role: $event.target.value })"><option v-for="r in ['admin', 'editor', 'sales']" :key="r">{{ r }}</option></select>
          <button type="button" class="mini-btn" @click="patch(row, { active: !row.active })">{{ row.active ? 'Disable' : 'Enable' }}</button>
          <button type="button" class="mini-btn" @click="patch(row, { signOut: true })">Sign out</button>
          <button type="button" class="mini-btn" @click="patch(row, { reset2fa: true })">Reset 2FA</button>
          <button type="button" class="mini-btn" @click="newLink(row)">{{ row.setup_pending ? 'New setup link' : 'Set up again' }}</button>
      </template>
    </DashList>

    <form class="panel grid gap-3 sm:grid-cols-3" @submit.prevent="sendInvite">
      <div class="sm:col-span-3">
        <h2>Add a user</h2>
        <p class="mt-1 text-sm text-ink-soft">They get a setup link where they choose their username and password, turn on two-step sign-in and save recovery codes. Editors see the whole dashboard but cannot open Settings or Users &amp; system, or change your blog schedule.</p>
      </div>
      <FormField v-model="invite.name" label="Name" optional />
      <FormField v-model="invite.email" label="Email" type="email" required />
      <FormField v-model="invite.role" label="Role" as="select" :options="['editor', 'sales', 'admin']" required />
      <div class="flex flex-wrap items-center gap-4 sm:col-span-3">
        <button class="btn-dark"><Icon name="mail" class="size-4" />Add and create setup link</button>
        <button type="button" class="link text-sm" :aria-expanded="withPassword" @click="withPassword = !withPassword">Or give a temporary password instead</button>
      </div>
    </form>

    <form v-if="withPassword" class="panel grid gap-3 sm:grid-cols-2" @submit.prevent="create">
      <h2 class="sm:col-span-2">Add a user with a temporary password</h2>
      <FormField v-model="form.name" label="Name" required />
      <FormField v-model="form.email" label="Email" type="email" required />
      <FormField v-model="form.role" label="Role" as="select" :options="['admin', 'editor', 'sales']" required />
      <FormField v-model="form.password" label="Temporary password (12+ characters)" type="password" autocomplete="new-password" minlength="12" required />
      <button class="btn-dark sm:w-fit"><Icon name="plus" class="size-4" />Create user</button>
    </form>
  </div>
</template>
