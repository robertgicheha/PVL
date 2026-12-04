<script setup>
useSeoMeta({ title: 'Forgot password | Pawil Ventures', robots: 'noindex, nofollow' });
const email = ref('');
const sent = ref(false);
const { busy, message, submit } = useSubmit();

async function send() {
  if (await submit('/api/auth/forgot', { email: email.value })) sent.value = true;
}
</script>

<template>
  <AuthPanel title="Forgot your password?" intro="Enter your account email and we will send you a link to choose a new one.">
    <div v-if="sent" role="status" class="mt-6 rounded-lg bg-brand-50 p-4 text-sm text-navy-900">
      <p>If <strong class="break-all">{{ email }}</strong> belongs to a dashboard account, a reset link is on its way. It expires in 30 minutes.</p>
      <p class="mt-2">Nothing arrived? Check your spam folder, or <button type="button" class="link" @click="sent = false">try again</button>.</p>
    </div>
    <form v-else class="mt-6 space-y-4" @submit.prevent="send">
      <FormField v-model="email" label="Email" type="email" autocomplete="username" placeholder="Enter your email" required />
      <ToastOn type="error" :text="message" />
      <button class="btn w-full rounded-full bg-navy-900 py-3 text-white hover:bg-navy-800" :disabled="busy">{{ busy ? 'Sending…' : 'Send reset link' }}</button>
    </form>
    <RouterLink to="/pvl" class="link mt-5 text-sm">Back to sign in</RouterLink>
  </AuthPanel>
</template>
