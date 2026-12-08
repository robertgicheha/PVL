<script setup>
const props = defineProps({ type: { type: String, default: 'contact' }, service: { type: String, default: '' } });
const { data: site } = await useSite();
const options = computed(() => [...site.value.services.map((s) => s.title), 'Other']);
const form = reactive({ name: '', phone: '', email: '', consent: false, service: props.service, message: '', preferredTime: '', website: '' });
const turnstile = ref('');
const box = ref(null);
const reference = ref('');
const { busy, message, errors, submit } = useSubmit();
const callback = computed(() => props.type === 'callback');

async function send() {
  const result = await submit('/api/leads', { ...form, ...visitInfo(), type: props.type, turnstile: turnstile.value });
  box.value?.reset();
  if (result) {
    reference.value = result.ref;
    dataLayer('generate_lead', { lead_type: props.type });
  }
}
</script>

<template>
  <FormSuccess v-if="reference" :reference="reference" />
  <form v-else class="relative space-y-4" @submit.prevent="send">
    <ContactFields :model-value="form" :errors="errors" :phone-optional="!callback" />
    <FormField v-if="callback" v-model="form.preferredTime" label="Best time to call" optional placeholder="For example: weekday evenings" />
    <template v-else>
      <FormField v-model="form.service" label="Service" as="select" :options="options" optional />
      <FormField v-model="form.message" label="How can we help?" as="textarea" required />
    </template>
    <HoneypotField v-model="form.website" />
    <TurnstileBox ref="box" v-model="turnstile" />
    <button class="btn-dark w-full" :disabled="busy">{{ busy ? 'Sending…' : callback ? 'Request a callback' : 'Send message' }}</button>
  </form>
</template>
