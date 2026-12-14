import { toast } from './useToast.js';

// What to say when a form goes through. `false` means nothing (a calculation, the first sign-in step).
const successFor = [
  ['/api/auth/login', false], ['/api/auth/totp', 'Signed in'], ['/api/auth/forgot', 'If the account exists, a reset link is on its way'],
  ['/api/auth/reset', 'Your password has been changed'], ['/api/estimate/enquiry', 'Sent. We will review it with you'], ['/api/estimate', false],
  ['/api/auth/setup/finish', 'Your account is ready'], ['/api/auth/setup', false],
  ['/api/bookings', 'Your booking request has been sent'], ['/api/profile-request', 'Thanks, the profile is ready below'], ['/api/leads', 'Your request has been sent'],
];

/** Shared submit handling: busy state, field errors, and a toast for success or failure. */
export function useSubmit() {
  const busy = ref(false);
  const message = ref('');
  const errors = ref({});

  async function submit(url, body) {
    busy.value = true;
    message.value = '';
    errors.value = {};
    try {
      const result = await $fetch(url, { method: 'POST', headers: { 'x-requested-with': 'pawil' }, body });
      const rule = successFor.find(([path]) => url.startsWith(path));
      const text = rule ? rule[1] : result?.message || 'Done';
      if (text) toast.success(text);
      return result;
    } catch (error) {
      errors.value = error.data?.fields || {};
      message.value = error.data?.error
        || 'We could not send your message. Please try again, or contact us on WhatsApp.';
      toast.error(message.value);
      return null;
    } finally {
      busy.value = false;
    }
  }
  return { busy, message, errors, submit };
}
