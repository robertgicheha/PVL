<script setup>
const route = useRoute();
const list = ref([]);
const current = ref(null);
const status = ref('open');
const draft = ref('');
const error = ref('');
const busy = ref(false);
const thread = ref(null);

async function loadList() {
  try { list.value = await adminFetch(`/api/admin/marketing/conversations?status=${status.value}`); } catch (e) { error.value = errorText(e); }
}
async function open(id) {
  try {
    current.value = await adminFetch(`/api/admin/marketing/conversations/${id}`);
    error.value = '';
    await nextTick();
    thread.value?.scrollTo({ top: thread.value.scrollHeight });
  } catch (e) { error.value = errorText(e); }
}
async function send() {
  if (!draft.value.trim()) return;
  busy.value = true; error.value = '';
  try {
    await adminFetch(`/api/admin/marketing/conversations/${current.value.id}/reply`, { method: 'POST', body: { body: draft.value } });
    draft.value = '';
    await open(current.value.id);
    await loadList();
  } catch (e) { error.value = errorText(e); } finally { busy.value = false; }
}
async function setStatus(value) {
  await adminFetch(`/api/admin/marketing/conversations/${current.value.id}/status`, { method: 'POST', body: { status: value } });
  current.value = null;
  await loadList();
}
let timer;
onMounted(async () => {
  await loadList();
  if (route.query.id) await open(route.query.id);
  // Light polling keeps new customer messages appearing without a refresh.
  timer = setInterval(async () => { await loadList(); if (current.value) { const m = current.value.messages.at(-1)?.id; const fresh = await adminFetch(`/api/admin/marketing/conversations/${current.value.id}`).catch(() => null); if (fresh && fresh.messages.at(-1)?.id !== m) { current.value = fresh; await nextTick(); thread.value?.scrollTo({ top: thread.value.scrollHeight }); } } }, 6000);
});
onBeforeUnmount(() => clearInterval(timer));
watch(status, loadList);
const aiResult = (out) => { if (out.text) draft.value = out.text; };
</script>

<template>
  <div class="space-y-4">
    <DashHero>
      <template #title>Conversations</template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <div class="grid gap-4 lg:grid-cols-[20rem_1fr]">
      <aside class="panel p-0">
        <div class="flex gap-2 border-b border-line p-3 text-sm"><button type="button" class="btn-line" :class="status === 'open' && 'bg-brand-50'" @click="status = 'open'">Open</button><button type="button" class="btn-line" :class="status === 'closed' && 'bg-brand-50'" @click="status = 'closed'">Closed</button></div>
        <ul class="max-h-[34rem] divide-y divide-line overflow-y-auto">
          <li v-for="c in list" :key="c.id">
            <button type="button" class="block w-full px-4 py-3 text-left hover:bg-mist" :class="current?.id === c.id && 'bg-brand-50'" @click="open(c.id)">
              <span class="flex items-center justify-between gap-2"><strong class="text-sm">{{ c.name || `+${c.external_id}` }}</strong><span v-if="c.unread" class="rounded-full bg-amber-400 px-2 text-xs font-bold">{{ c.unread }}</span></span>
              <span class="block text-xs text-ink-soft">{{ c.channel === 'whatsapp' ? 'WhatsApp' : 'Website chat' }} · {{ dateTime(c.last_message_at) }}</span>
              <span class="mt-1 block truncate text-sm">{{ c.preview }}</span>
            </button>
          </li>
          <li v-if="!list.length" class="p-4 text-sm text-ink-soft">No conversations here. WhatsApp messages and website chats appear automatically once connected in Settings.</li>
        </ul>
      </aside>

      <section v-if="current" class="panel flex min-h-[28rem] flex-col p-0">
        <header class="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
          <div><h2 class="text-base">{{ current.name || `+${current.external_id}` }}</h2><p class="text-xs text-ink-soft">{{ current.channel === 'whatsapp' ? `WhatsApp +${current.external_id}` : 'Website chat' }}<template v-if="current.contact_id"> · <RouterLink :to="`/admin/contacts/${current.contact_id}`" class="link">Open contact</RouterLink></template></p></div>
          <button type="button" class="btn-line" @click="setStatus(current.status === 'open' ? 'closed' : 'open')">{{ current.status === 'open' ? 'Close' : 'Reopen' }}</button>
        </header>
        <div ref="thread" class="max-h-96 flex-1 space-y-3 overflow-y-auto p-4">
          <div v-for="m in current.messages" :key="m.id" class="flex" :class="m.direction === 'out' ? 'justify-end' : ''">
            <div class="max-w-[80%] rounded-lg px-3 py-2 text-sm" :class="m.direction === 'out' ? 'bg-brand-700 text-white' : 'bg-mist'">
              <p class="whitespace-pre-wrap">{{ m.body }}</p>
              <p class="mt-1 text-[11px] opacity-75">{{ dateTime(m.created_at) }}<template v-if="m.sender"> · {{ m.sender }}</template><template v-if="m.direction === 'out' && current.channel === 'whatsapp'"> · {{ m.status }}</template></p>
              <p v-if="m.error" class="text-xs text-red-200">{{ m.error }}</p>
            </div>
          </div>
        </div>
        <form class="space-y-2 border-t border-line p-4" @submit.prevent="send">
          <p v-if="!current.windowOpen" class="rounded bg-amber-50 p-2 text-sm text-amber-900">More than 24 hours since this customer wrote. WhatsApp will only accept an approved template, which you can send from a campaign or automation.</p>
          <AiAssist kind="reply" :history="current.messages" placeholder="Optional: what should the reply say? Leave blank to let AI suggest one." @result="aiResult" />
          <label class="sr-only" for="reply">Reply</label>
          <textarea id="reply" v-model="draft" class="input" rows="3" placeholder="Write a reply…" :disabled="!current.windowOpen" />
          <button class="btn-dark" :disabled="busy || !current.windowOpen || !draft.trim()"><Icon name="mail" class="size-4" />Send reply</button>
        </form>
      </section>
      <p v-else class="panel text-sm text-ink-soft">Choose a conversation to read and reply.</p>
    </div>
  </div>
</template>
