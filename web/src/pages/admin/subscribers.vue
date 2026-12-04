<script setup>const { data, error } = useAdminData('/api/admin/subscribers', []);
const card = (r) => ({ title: r.email, sub: dateTime(r.created_at), status: r.status, icon: 'mail' });
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Newsletter sign-ups</template>
      <template #about>Everyone who used the website form. Confirmed people are in your <RouterLink to="/admin/contacts?status=subscribed" class="link">Contacts</RouterLink> and receive campaigns.</template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <DashList :items="data || []" :card="card" name="subscribers" empty="No sign-ups yet.">
      <AdminList title="Double opt-in list" :rows="data || []" :columns="[['email', 'Email'], ['status', 'Status'], ['created_at', 'Signed up', dateTime], ['confirmed_at', 'Confirmed', dateTime]]" />
    </DashList>
  </div>
</template>
