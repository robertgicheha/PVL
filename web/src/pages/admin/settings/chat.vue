<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/settings/runtime');
const form = reactive({ chatProvider: 'none', chatWelcome: '', chatOffline: '', tawkId: '', crispId: '', tawkAdminWidget: false });
const error = ref('');
const notice = ref('');
watch(data, (v) => { if (v) Object.assign(form, v.chat); }, { immediate: true });
async function save() {
  error.value = ''; notice.value = '';
  try { await adminFetch('/api/admin/settings/chat', { method: 'PUT', body: form }); notice.value = 'Saved. The website shows the change within a minute.'; await load(); } catch (e) { error.value = errorText(e); }
}
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Settings</template>
    </DashHero>
    <SettingsTabs />
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />
    <form v-if="data" class="panel space-y-4" @submit.prevent="save">
      <h2>Live chat on the website</h2>
      <fieldset class="space-y-2">
        <legend class="label">Chat provider</legend>
        <label class="flex gap-2 text-sm"><input v-model="form.chatProvider" type="radio" value="none"> Off (visitors use the WhatsApp button)</label>
        <label class="flex gap-2 text-sm"><input v-model="form.chatProvider" type="radio" value="builtin"> <span><strong>Built-in chat</strong>: messages arrive in <RouterLink to="/admin/conversations" class="link">Conversations</RouterLink> with email alerts to the team and AI reply suggestions.</span></label>
        <label class="flex gap-2 text-sm"><input v-model="form.chatProvider" type="radio" value="tawk"> <span><strong>Tawk.to</strong>: the Tawk.to widget appears on the website and you answer in Tawk.to.</span></label>
        <label class="flex gap-2 text-sm"><input v-model="form.chatProvider" type="radio" value="crisp"> <span><strong>Crisp</strong></span></label>
      </fieldset>
      <div v-if="form.chatProvider === 'builtin'" class="grid gap-3 sm:grid-cols-2">
        <FormField v-model="form.chatWelcome" label="Greeting shown in the chat window" placeholder="Hi! How can we help with your project?" optional />
        <FormField v-model="form.chatOffline" label="Note shown outside office hours" placeholder="We reply on the next working day, or WhatsApp us." optional />
      </div>
      <div v-if="form.chatProvider === 'tawk'" class="space-y-3 rounded bg-mist p-4">
        <FormField v-model="form.tawkId" label="Tawk.to property ID / widget ID" placeholder="64ab12cd…/1h4xyz…" />
        <p class="text-xs text-ink-soft">In Tawk.to open <em>Administration, Channels, Chat Widget</em> and copy the "Widget Code". The two IDs are in the script address: <code>embed.tawk.to/PROPERTY_ID/WIDGET_ID</code>. Enter them as PROPERTY_ID/WIDGET_ID.</p>
        <label class="flex gap-2 text-sm"><input v-model="form.tawkAdminWidget" type="checkbox"> Also show the Tawk.to widget inside this dashboard so you can answer chats here</label>
        <a href="https://dashboard.tawk.to" target="_blank" rel="noopener" class="link">Open the Tawk.to dashboard</a>
      </div>
      <FormField v-if="form.chatProvider === 'crisp'" v-model="form.crispId" label="Crisp website ID" />
      <p class="text-xs text-ink-soft">Chat only starts after a visitor accepts functional cookies, and WhatsApp stays available as the fallback.</p>
      <button class="btn-dark"><Icon name="save" class="size-4" />Save</button>
    </form>
  </div>
</template>
