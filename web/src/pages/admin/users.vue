<script setup>
const { data, error, load } = useAdminData('/api/admin/users', []);
const form = reactive({ name: '', email: '', role: 'editor', password: '' });
async function act(url, method, body) {
  try {
    await adminFetch(url, { method, body });
    await load();
    return true;
  } catch (e) {
    error.value = errorText(e);
    return false;
  }
}
async function create() {
  if (await act('/api/admin/users', 'POST', { ...form })) Object.assign(form, { name: '', email: '', password: '' });
}
const patch = (user, body) => act(`/api/admin/users/${user.id}`, 'PATCH', body);
const card = (u) => ({ title: u.name, sub: u.email, meta: [u.totp_enabled ? 'Two-factor on' : 'Two-factor at next sign-in'], status: u.active ? 'active' : 'disabled', icon: 'user' });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Users and roles</template>
      <template #about><strong>Admin</strong>: everything. <strong>Editor</strong>: website content. <strong>Sales</strong>: leads and bookings. When staff leave, select Disable: access ends immediately.</template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <DashList :items="data || []" :card="card" name="users" empty="Nothing here yet.">
      <div class="panel overflow-x-auto">
        <table class="table">
          <thead><tr><th>Name</th><th>Role</th><th>2FA</th><th>Actions</th></tr></thead>
          <tbody>
            <tr v-for="u in data" :key="u.id">
              <td>{{ u.name }}<br><span class="text-xs">{{ u.email }}</span></td>
              <td><select class="input" :aria-label="`Role for ${u.name}`" :value="u.role" @change="patch(u, { role: $event.target.value })"><option v-for="r in ['admin', 'editor', 'sales']" :key="r">{{ r }}</option></select></td>
              <td>{{ u.totp_enabled ? 'On' : 'Set up at next sign-in' }}</td>
              <td class="space-x-3"><button type="button" class="link" @click="patch(u, { active: !u.active })">{{ u.active ? 'Disable' : 'Enable' }}</button><button type="button" class="link" @click="patch(u, { signOut: true })">Sign out</button><button type="button" class="link" @click="patch(u, { reset2fa: true })">Reset 2FA</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <template #actions="{ row }">
          <select class="mini-select" :aria-label="`Role for ${row.name}`" :value="row.role" @change="patch(row, { role: $event.target.value })"><option v-for="r in ['admin', 'editor', 'sales']" :key="r">{{ r }}</option></select>
          <button type="button" class="mini-btn" @click="patch(row, { active: !row.active })">{{ row.active ? 'Disable' : 'Enable' }}</button>
          <button type="button" class="mini-btn" @click="patch(row, { signOut: true })">Sign out</button>
          <button type="button" class="mini-btn" @click="patch(row, { reset2fa: true })">Reset 2FA</button>
      </template>
    </DashList>
    <form class="panel grid gap-3 sm:grid-cols-2" @submit.prevent="create">
      <h2 class="sm:col-span-2">Add a user</h2>
      <FormField v-model="form.name" label="Name" required />
      <FormField v-model="form.email" label="Email" type="email" required />
      <FormField v-model="form.role" label="Role" as="select" :options="['admin', 'editor', 'sales']" required />
      <FormField v-model="form.password" label="Temporary password (12+ characters)" type="password" autocomplete="new-password" minlength="12" required />
      <button class="btn-dark sm:w-fit"><Icon name="plus" class="size-4" />Create user</button>
    </form>
  </div>
</template>
