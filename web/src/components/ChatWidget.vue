<script setup>
// Built-in website chat. Messages go to the dashboard (Conversations); the team is alerted by email.
const { data: site } = await useSite();
const open = ref(false);
const visitor = ref('');
const messages = ref([]);
const draft = ref('');
const form = reactive({ name: '', email: '', website: '' });
const turnstile = ref('');
const box = ref(null);
const error = ref('');
const busy = ref(false);
const list = ref(null);
let timer = null;
const KEY = 'pv_chat';

onMounted(() => { visitor.value = localStorage.getItem(KEY) || ''; });

const scroll = async () => { await nextTick(); list.value?.scrollTo({ top: list.value.scrollHeight }); };
async function poll() {
  if (!visitor.value) return;
  try {
    const after = messages.value.at(-1)?.id || 0;
    const fresh = await $fetch(`/api/chat/poll?visitor=${visitor.value}&after=${after}`);
    if (fresh.length) { messages.value.push(...fresh); scroll(); }
  } catch (e) {
    if (e.status === 404) { localStorage.removeItem(KEY); visitor.value = ''; messages.value = []; }
  }
}
function start() {
  stop();
  poll();
  timer = setInterval(poll, 4000);
}
const stop = () => { clearInterval(timer); timer = null; };
watch(open, (isOpen) => { if (isOpen) start(); else stop(); });
onBeforeUnmount(stop);

const headers = { 'x-requested-with': 'pawil' };
async function send() {
  const text = draft.value.trim();
  if (!text) return;
  busy.value = true; error.value = '';
  try {
    if (!visitor.value) {
      const out = await $fetch('/api/chat/start', { method: 'POST', headers, body: { ...form, message: text, turnstile: turnstile.value } });
      visitor.value = out.visitor;
      localStorage.setItem(KEY, out.visitor);
      box.value?.reset?.();
      dataLayer('generate_lead', { lead_type: 'chat' });
      start();
    } else {
      await $fetch('/api/chat/send', { method: 'POST', headers, body: { visitor: visitor.value, message: text } });
    }
    draft.value = '';
    await poll();
  } catch (e) {
    error.value = e.data?.fields ? Object.values(e.data.fields).join(' ') : e.data?.error || 'Could not send. Please try again or use WhatsApp.';
  } finally { busy.value = false; }
}
</script>

<template>
  <div v-if="site.chatProvider === 'builtin'" class="fixed right-4 bottom-[10.5rem] z-20 md:bottom-[6.5rem]">
    <section v-if="open" class="absolute right-0 bottom-16 flex max-h-[32rem] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-lg border border-line bg-white shadow-2xl" aria-label="Chat with Pawil Ventures">
      <header class="flex items-center justify-between bg-brand-700 px-4 py-3 text-white">
        <div><p class="text-sm font-bold">Chat with Pawil Ventures</p><p class="text-xs text-white/85">{{ site.chatOffline || 'We usually reply within office hours.' }}</p></div>
        <button type="button" class="grid size-8 place-items-center rounded hover:bg-white/15" aria-label="Close chat" @click="open = false"><Icon name="close" class="size-5" /></button>
      </header>
      <div ref="list" class="min-h-40 flex-1 space-y-2 overflow-y-auto bg-mist p-3" aria-live="polite">
        <p v-if="!messages.length" class="rounded bg-white p-3 text-sm">{{ site.chatWelcome || 'Hi! How can we help with your project?' }}</p>
        <div v-for="m in messages" :key="m.id" class="flex" :class="m.direction === 'in' ? 'justify-end' : ''">
          <p class="max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap" :class="m.direction === 'in' ? 'bg-brand-700 text-white' : 'bg-white'">{{ m.body }}</p>
        </div>
      </div>
      <form class="space-y-2 border-t border-line p-3" @submit.prevent="send">
        <template v-if="!visitor">
          <div class="grid grid-cols-2 gap-2"><input v-model="form.name" class="input" placeholder="Your name" aria-label="Your name" maxlength="80"><input v-model="form.email" type="email" class="input" placeholder="Email (optional)" aria-label="Email (optional)" maxlength="190"></div>
          <HoneypotField v-model="form.website" />
          <TurnstileBox ref="box" v-model="turnstile" />
        </template>
        <div class="flex gap-2"><input v-model="draft" class="input" placeholder="Type a message…" aria-label="Message" maxlength="1000" required><button class="btn-brand shrink-0" :disabled="busy">Send</button></div>
        <p v-if="error" role="alert" class="error-text">{{ error }}</p>
        <p v-if="!visitor" class="text-[11px] text-ink-soft">By sending a message you agree we may reply to you. See our <RouterLink to="/privacy" class="underline">privacy policy</RouterLink>.</p>
      </form>
    </section>
    <button type="button" class="grid size-14 place-items-center rounded-full bg-brand-700 text-white shadow-xl transition hover:scale-105" :aria-expanded="open" aria-label="Open live chat" @click="open = !open">
      <Icon :name="open ? 'close' : 'quote'" class="size-7" />
    </button>
  </div>
</template>
